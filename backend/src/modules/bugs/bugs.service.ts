import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../errors/AppError';
import type { AuthUser } from '../../constants';
import type { CreateBugInput, ListBugsInput } from './bugs.schemas';

const bugInclude = {
  reporter: { select: { id: true, name: true, email: true } },
  assignee: { select: { id: true, name: true, email: true } },
} satisfies Prisma.BugInclude;

function asciiLower(value: string): string {
  return value.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
}

export async function listBugs(input: ListBugsInput) {
  // RD-01..RD-04: filtros AND, búsqueda ASCII insensible a mayúsculas y paginación acotada.
  const { q, page, pageSize, sort, ...filters } = input;
  const where: Prisma.BugWhereInput = {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.priority ? { priority: filters.priority } : {}),
    ...(filters.assigneeId ? { assigneeId: filters.assigneeId } : {}),
    ...(filters.reporterId ? { reporterId: filters.reporterId } : {}),
  };
  const [field, direction] = sort.startsWith('-')
    ? [sort.slice(1), 'desc']
    : [sort, 'asc'];
  const orderBy = [{ [field]: direction }, { id: direction }] as Prisma.BugOrderByWithRelationInput[];
  const candidates = await prisma.bug.findMany({ where, include: bugInclude, orderBy });
  const filtered = q
    ? candidates.filter((bug) => {
        const needle = asciiLower(q);
        return asciiLower(bug.title).includes(needle) || asciiLower(bug.description).includes(needle);
      })
    : candidates;
  const start = (page - 1) * pageSize;
  return { data: filtered.slice(start, start + pageSize), page, pageSize, total: filtered.length };
}

export async function createBug(actor: AuthUser, input: CreateBugInput) {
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
