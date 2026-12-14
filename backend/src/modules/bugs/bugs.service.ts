import type { Bug, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../errors/AppError';
import type { AuthUser, BugStatus } from '../../constants';
import type {
  AssignBugInput,
  ChangeStatusInput,
  CreateBugInput,
  ListBugsInput,
  UpdateBugInput,
} from './bugs.schemas';
import { getTransition } from './bug-status';

const bugInclude = {
  reporter: { select: { id: true, name: true, email: true, isAgent: true } },
  assignee: { select: { id: true, name: true, email: true, isAgent: true } },
} satisfies Prisma.BugInclude;

export async function listBugs(input: ListBugsInput) {
  // RD-01..RD-04: filtros AND, búsqueda ASCII insensible a mayúsculas y paginación acotada.
  const { q, page, pageSize, sort, ...filters } = input;
  const where: Prisma.BugWhereInput = {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.priority ? { priority: filters.priority } : {}),
    ...(filters.assigneeId ? { assigneeId: filters.assigneeId } : {}),
    ...(filters.reporterId ? { reporterId: filters.reporterId } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q } },
            { description: { contains: q } },
          ],
        }
      : {}),
  };
  const [field, direction] = sort.startsWith('-')
    ? [sort.slice(1), 'desc']
    : [sort, 'asc'];
  const orderBy = [{ [field]: direction }, { id: direction }] as Prisma.BugOrderByWithRelationInput[];
  const [total, data] = await Promise.all([
    prisma.bug.count({ where }),
    prisma.bug.findMany({
      where,
      include: bugInclude,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return { data, page, pageSize, total };
}

export async function createBug(actor: AuthUser, input: CreateBugInput) {
  // RN-17: el Agente IA solo trabaja sobre bugs que un ADMIN le asignó.
  if (actor.isAgent) throw new AppError(403, 'FORBIDDEN', 'El Agente IA no puede crear bugs');
  // RN-03, RN-04: el servidor fija el reporter y el estado inicial sin crear historial.
  return prisma.bug.create({
    data: {
      title: input.title,
      description: input.description,
      stepsToReproduce: input.stepsToReproduce ?? null,
      priority: input.priority,
      status: 'ABIERTO',
      reporterId: actor.id,
      assigneeId: null,
      closedAt: null,
    },
    include: bugInclude,
  });
}

export async function getBug(id: number) {
  const bug = await prisma.bug.findUnique({ where: { id }, include: bugInclude });
  if (!bug) throw new AppError(404, 'NOT_FOUND', 'Bug no encontrado');
  return bug;
}

export async function updateBug(actor: AuthUser, id: number, input: UpdateBugInput) {
  return prisma.$transaction(async (tx) => {
    const bug = await tx.bug.findUnique({ where: { id } });
    if (!bug) throw new AppError(404, 'NOT_FOUND', 'Bug no encontrado');

    // RN-17: el Agente IA no edita bugs; su alcance son comentarios y estados asignados.
    if (actor.isAgent) throw new AppError(403, 'FORBIDDEN', 'El Agente IA no puede editar bugs');
    // RN-08: los DEVELOPER solo editan sus reportes y no pueden cambiar prioridad.
    if (actor.role === 'DEVELOPER' && (actor.id !== bug.reporterId || input.priority !== undefined)) {
      throw new AppError(403, 'FORBIDDEN', 'No tienes permiso para editar este bug');
    }
    // RN-09: un bug cerrado solo puede modificarse después de reabrirlo.
    if (bug.status === 'CERRADO') {
      throw new AppError(409, 'BUG_CLOSED', 'El bug está cerrado; reábrelo para modificarlo');
    }

    // RN-10: cada campo cambiado, incluidos los pasos, se guarda junto con el bug.
    const fields = ['title', 'description', 'stepsToReproduce', 'priority'] as const;
    const updateData: Prisma.BugUpdateInput = {};
    const history: Prisma.BugHistoryCreateManyInput[] = [];
    for (const field of fields) {
      const next = input[field];
      const previous = bug[field as keyof Bug];
      if (next === undefined || next === previous) continue;
      switch (field) {
        case 'title':
          updateData.title = input.title!;
          break;
        case 'description':
          updateData.description = input.description!;
          break;
        case 'stepsToReproduce':
          updateData.stepsToReproduce = input.stepsToReproduce ?? null;
          break;
        case 'priority':
          updateData.priority = input.priority!;
          break;
      }
      history.push({
        bugId: id,
        userId: actor.id,
        field,
        oldValue: previous === null ? null : String(previous),
        newValue: next === null ? null : String(next),
      });
    }
    if (history.length === 0) {
      return tx.bug.findUnique({ where: { id }, include: bugInclude });
    }

    await tx.bug.update({ where: { id }, data: updateData });
    await tx.bugHistory.createMany({ data: history });
    return tx.bug.findUnique({ where: { id }, include: bugInclude });
  });
}

export async function assignBug(id: number, input: AssignBugInput, actor: AuthUser) {
  return prisma.$transaction(async (tx) => {
    const bug = await tx.bug.findUnique({ where: { id } });
    if (!bug) throw new AppError(404, 'NOT_FOUND', 'Bug no encontrado');
    // RN-09: no se asigna ni desasigna un bug cerrado.
    if (bug.status === 'CERRADO') {
      throw new AppError(409, 'BUG_CLOSED', 'El bug está cerrado; reábrelo para modificarlo');
    }

    if (input.assigneeId !== null) {
      const assignee = await tx.user.findUnique({ where: { id: input.assigneeId } });
      if (!assignee) throw new AppError(404, 'NOT_FOUND', 'Usuario asignado no encontrado');
      // RN-02: solo se asignan usuarios activos.
      if (!assignee.active) {
        throw new AppError(409, 'ASSIGNEE_INACTIVE', 'No se puede asignar a un usuario desactivado');
      }
    } else if (bug.status !== 'ABIERTO') {
      // RN-07: los bugs en curso o resueltos deben conservar un responsable.
      throw new AppError(409, 'ASSIGNEE_REQUIRED', 'Solo se puede desasignar un bug ABIERTO');
    }

    if (bug.assigneeId === input.assigneeId) {
      return tx.bug.findUnique({ where: { id }, include: bugInclude });
    }

    // RN-07, RN-10: el cambio de asignado y su historial son atómicos.
    await tx.bug.update({ where: { id }, data: { assigneeId: input.assigneeId } });
    await tx.bugHistory.create({
      data: {
        bugId: id,
        userId: actor.id,
        field: 'assigneeId',
        oldValue: bug.assigneeId === null ? null : String(bug.assigneeId),
        newValue: input.assigneeId === null ? null : String(input.assigneeId),
      },
    });
    return tx.bug.findUnique({ where: { id }, include: bugInclude });
  });
}

export async function changeBugStatus(actor: AuthUser, id: number, input: ChangeStatusInput) {
  return prisma.$transaction(async (tx) => {
    const bug = await tx.bug.findUnique({ where: { id } });
    if (!bug) throw new AppError(404, 'NOT_FOUND', 'Bug no encontrado');

    // RN-06: se rechazan todos los pares que no aparecen en la tabla pura.
    const transition = getTransition(bug.status as BugStatus, input.status);
    if (!transition) {
      throw new AppError(409, 'INVALID_TRANSITION', `No se puede pasar de ${bug.status} a ${input.status}`, {
        from: bug.status,
        to: input.status,
      });
    }
    // RN-06, RN-07: la asignación se valida antes de comprobar permisos.
    if (transition.requiresAssignee && bug.assigneeId === null) {
      throw new AppError(409, 'ASSIGNEE_REQUIRED', 'El bug debe estar asignado');
    }
    // RN-17: el Agente IA solo avanza bugs propios por las dos transiciones aprobadas.
    const agentTransitionAllowed =
      (bug.status === 'ABIERTO' && input.status === 'EN_PROGRESO') ||
      (bug.status === 'EN_PROGRESO' && input.status === 'RESUELTO');
    if (actor.isAgent && (!agentTransitionAllowed || bug.assigneeId !== actor.id)) {
      throw new AppError(403, 'FORBIDDEN', 'El Agente IA solo puede avanzar bugs asignados a él');
    }
    // RN-07: ADMIN gestiona todas las transiciones; DEVELOPER solo las propias asignadas.
    if (
      actor.role !== 'ADMIN' &&
      (transition.adminOnly || bug.assigneeId !== actor.id)
    ) {
      throw new AppError(403, 'FORBIDDEN', 'No tienes permiso para cambiar el estado de este bug');
    }
    // RN-06: cerrar desde ABIERTO o EN_PROGRESO exige un motivo.
    if (transition.requiresComment && !input.comment) {
      throw new AppError(400, 'COMMENT_REQUIRED', 'Debes indicar el motivo del cierre');
    }

    // RN-06, RN-10, RN-11, RN-12: estado, historial, fecha y comentario se confirman juntos.
    const closedAt = input.status === 'CERRADO' ? new Date() : bug.status === 'CERRADO' ? null : undefined;
    await tx.bug.update({
      where: { id },
      data: {
        status: input.status,
        ...(closedAt === undefined ? {} : { closedAt }),
      },
    });
    await tx.bugHistory.create({
      data: {
        bugId: id,
        userId: actor.id,
        field: 'status',
        oldValue: bug.status,
        newValue: input.status,
      },
    });
    if (input.comment) {
      await tx.comment.create({ data: { bugId: id, authorId: actor.id, body: input.comment } });
    }
    return tx.bug.findUnique({ where: { id }, include: bugInclude });
  });
}
