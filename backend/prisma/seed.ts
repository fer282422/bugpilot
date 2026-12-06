import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma';
import type { BugStatus } from '../src/constants';

const day = 24 * 60 * 60 * 1000;
const templates = [
  'El login rechaza emails con mayúsculas',
  'El botón Guardar no responde',
  'Error 500 al exportar un reporte',
  'La búsqueda no encuentra facturas',
  'El selector de fechas muestra un día menos',
  'El perfil pierde cambios al actualizar',
  'El menú lateral se superpone al modal',
  'La sesión no se cierra en otra pestaña',
  'La tabla de usuarios duplica filas',
  'El filtro de prioridad conserva valores viejos',
  'La carga de adjuntos no indica progreso',
  'El resumen cuenta bugs cerrados como abiertos',
  'El formulario acepta títulos vacíos',
  'El historial omite cambios en los pasos',
  'La asignación conserva un usuario inactivo',
  'La gráfica no presenta prioridades sin datos',
  'La paginación salta el último resultado',
  'El comentario pierde saltos de línea',
  'La fecha de cierre no se limpia al reabrir',
  'El botón de reintento envía dos solicitudes',
];

const statuses: BugStatus[] = [
  'ABIERTO', 'EN_PROGRESO', 'RESUELTO', 'CERRADO', 'ABIERTO',
  'EN_PROGRESO', 'RESUELTO', 'CERRADO', 'ABIERTO', 'EN_PROGRESO',
  'RESUELTO', 'CERRADO', 'ABIERTO', 'EN_PROGRESO', 'RESUELTO',
  'CERRADO', 'ABIERTO', 'EN_PROGRESO', 'RESUELTO', 'CERRADO',
];
const priorities = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'] as const;

async function main() {
  const passwordHash = await bcrypt.hash('Admin123!', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@bugpilot.dev' },
    update: { name: 'Admin BugPilot', role: 'ADMIN', active: true, passwordHash },
    create: { name: 'Admin BugPilot', email: 'admin@bugpilot.dev', role: 'ADMIN', active: true, passwordHash },
  });
  const devHash = await bcrypt.hash('Dev12345!', 10);
  const developers = await Promise.all([
    prisma.user.upsert({
      where: { email: 'ana@bugpilot.dev' },
      update: { name: 'Ana García', role: 'DEVELOPER', active: true, passwordHash: devHash },
      create: { name: 'Ana García', email: 'ana@bugpilot.dev', role: 'DEVELOPER', active: true, passwordHash: devHash },
    }),
    prisma.user.upsert({
      where: { email: 'luis@bugpilot.dev' },
      update: { name: 'Luis Pérez', role: 'DEVELOPER', active: true, passwordHash: devHash },
      create: { name: 'Luis Pérez', email: 'luis@bugpilot.dev', role: 'DEVELOPER', active: true, passwordHash: devHash },
    }),
    prisma.user.upsert({
      where: { email: 'sofia@bugpilot.dev' },
      update: { name: 'Sofía Torres', role: 'DEVELOPER', active: false, passwordHash: devHash },
      create: { name: 'Sofía Torres', email: 'sofia@bugpilot.dev', role: 'DEVELOPER', active: false, passwordHash: devHash },
    }),
  ]);

  // RN-02: la cuenta de Sofía queda inactiva para verificar login, token y asignación.
  const previousDemoBugs = await prisma.bug.findMany({
    where: { title: { startsWith: 'Demo: ' } },
    select: { id: true },
  });
  const previousIds = previousDemoBugs.map((bug) => bug.id);
  if (previousIds.length > 0) {
    await prisma.$transaction([
      prisma.comment.deleteMany({ where: { bugId: { in: previousIds } } }),
      prisma.bugHistory.deleteMany({ where: { bugId: { in: previousIds } } }),
      prisma.bug.deleteMany({ where: { id: { in: previousIds } } }),
    ]);
  }

  for (let index = 0; index < templates.length; index += 1) {
    const status = statuses[index];
    const assignee =
      status === 'EN_PROGRESO' || status === 'RESUELTO' || (status === 'CERRADO' && index % 2 === 0)
        ? developers[index % 2]
        : status === 'ABIERTO' && index % 2 === 0
          ? developers[index % 2]
          : null;
    const createdAt = new Date(Date.now() - (templates.length - index) * day);
    const closedAt = status === 'CERRADO' ? new Date(createdAt.getTime() + 6 * 60 * 60 * 1000) : null;
    const bug = await prisma.bug.create({
      data: {
        title: `Demo: ${templates[index]}`,
        description: `El equipo reporta que ${templates[index].toLowerCase()}. El comportamiento se reproduce en el entorno local de demostración.`,
        stepsToReproduce: index % 2 === 0 ? '1. Abrir el módulo\n2. Repetir la acción indicada' : null,
        status,
        priority: priorities[index % priorities.length],
        reporterId: index % 3 === 0 ? admin.id : developers[index % 2].id,
        assigneeId: assignee?.id ?? null,
        createdAt,
        ...(closedAt ? { closedAt } : {}),
      },
    });

    const history: Array<{
      bugId: number;
      userId: number;
      field: string;
      oldValue: string | null;
      newValue: string | null;
      createdAt: Date;
    }> = [];
    if (assignee) {
      history.push({
        bugId: bug.id,
        userId: admin.id,
        field: 'assigneeId',
        oldValue: null,
        newValue: String(assignee.id),
        createdAt: new Date(createdAt.getTime() + 60_000),
      });
    }
    if (status === 'EN_PROGRESO' || status === 'RESUELTO') {
      history.push({
        bugId: bug.id,
        userId: assignee!.id,
        field: 'status',
        oldValue: 'ABIERTO',
        newValue: 'EN_PROGRESO',
        createdAt: new Date(createdAt.getTime() + 120_000),
      });
    }
    if (status === 'RESUELTO') {
      history.push({
        bugId: bug.id,
        userId: assignee!.id,
        field: 'status',
        oldValue: 'EN_PROGRESO',
        newValue: 'RESUELTO',
        createdAt: new Date(createdAt.getTime() + 180_000),
      });
    }
    if (status === 'CERRADO') {
      history.push({
        bugId: bug.id,
        userId: admin.id,
        field: 'status',
        oldValue: 'ABIERTO',
        newValue: 'CERRADO',
        createdAt: closedAt!,
      });
    }
    if (history.length > 0) await prisma.bugHistory.createMany({ data: history });

    if (status === 'CERRADO') {
      await prisma.comment.create({
        data: {
          bugId: bug.id,
          authorId: admin.id,
          body: 'Cerrado para la demo: comportamiento esperado o corregido.',
          createdAt: closedAt!,
        },
      });
    } else if (index % 3 === 0) {
      await prisma.comment.create({
        data: {
          bugId: bug.id,
          authorId: assignee?.id ?? admin.id,
          body: 'Revisado durante la preparación de los datos de demostración.',
          createdAt: new Date(createdAt.getTime() + 240_000),
        },
      });
    }
  }

  process.stdout.write('Seed listo: 1 ADMIN, 3 DEVELOPER y 20 bugs de demostración.\n');
}

main()
  .catch((error: unknown) => {
    process.stderr.write(`${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
