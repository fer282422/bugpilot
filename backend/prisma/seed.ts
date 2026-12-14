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
const plantedBugs = [
  {
    title: 'El cupón de bienvenida se aplica dos veces al total del carrito',
    description:
      'Al consultar el total con el cupón BIENVENIDA10, el descuento del 10% se aplica dos veces y el redondeo no coincide con una sola aplicación monetaria a dos decimales. Para un subtotal de USD 5.83, el total esperado es USD 5.25, pero la API devuelve un monto menor.',
    stepsToReproduce:
      '1. Agregar Café molido (USD 3.33) al carrito.\n2. Agregar Pan artesanal (USD 2.50) al carrito.\n3. Consultar GET /api/cart/total?coupon=BIENVENIDA10.\n4. Comparar el resultado con un descuento único del 10% y redondeo final a dos decimales.',
    priority: 'ALTA',
  },
  {
    title: 'La búsqueda refleja HTML del término sin escapar',
    description:
      'La página de búsqueda inserta directamente en su respuesta HTML el término enviado en q. Un término que contiene etiquetas script se devuelve como marcado ejecutable en lugar de texto escapado.',
    stepsToReproduce:
      '1. Solicitar GET /search?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E.\n2. Revisar el HTML de la respuesta.\n3. Confirmar que el elemento script se devuelve sin escapar.',
    priority: 'CRITICA',
  },
  {
    title: 'El endpoint de clientes devuelve datos personales sin autenticación',
    description:
      'GET /api/admin/customers expone nombres, correos y direcciones de clientes sin verificar una sesión administrativa. Cualquier cliente puede consultar esos datos aunque no haya iniciado sesión.',
    stepsToReproduce:
      '1. Omitir la cabecera Authorization.\n2. Solicitar GET /api/admin/customers.\n3. Confirmar que la respuesta contiene nombres, correos y direcciones de clientes.',
    priority: 'CRITICA',
  },
] as const;

export async function seedDemoData() {
  const passwordHash = await bcrypt.hash('Admin123!', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@bugpilot.dev' },
    update: { name: 'Admin BugPilot', role: 'ADMIN', active: true, isAgent: false, passwordHash },
    create: { name: 'Admin BugPilot', email: 'admin@bugpilot.dev', role: 'ADMIN', active: true, isAgent: false, passwordHash },
  });
  const devHash = await bcrypt.hash('Dev12345!', 10);
  const developers = await Promise.all([
    prisma.user.upsert({
      where: { email: 'ana@bugpilot.dev' },
      update: { name: 'Ana García', role: 'DEVELOPER', active: true, isAgent: false, passwordHash: devHash },
      create: { name: 'Ana García', email: 'ana@bugpilot.dev', role: 'DEVELOPER', active: true, isAgent: false, passwordHash: devHash },
    }),
    prisma.user.upsert({
      where: { email: 'luis@bugpilot.dev' },
      update: { name: 'Luis Pérez', role: 'DEVELOPER', active: true, isAgent: false, passwordHash: devHash },
      create: { name: 'Luis Pérez', email: 'luis@bugpilot.dev', role: 'DEVELOPER', active: true, isAgent: false, passwordHash: devHash },
    }),
    prisma.user.upsert({
      where: { email: 'sofia@bugpilot.dev' },
      update: { name: 'Sofía Torres', role: 'DEVELOPER', active: false, isAgent: false, passwordHash: devHash },
      create: { name: 'Sofía Torres', email: 'sofia@bugpilot.dev', role: 'DEVELOPER', active: false, isAgent: false, passwordHash: devHash },
    }),
  ]);

  const agentHash = await bcrypt.hash('Agent123!', 10);
  const agent = await prisma.user.upsert({
    where: { email: 'agente-ia@bugpilot.dev' },
    update: { name: 'Agente IA', role: 'DEVELOPER', active: true, isAgent: true, passwordHash: agentHash },
    create: { name: 'Agente IA', email: 'agente-ia@bugpilot.dev', role: 'DEVELOPER', active: true, isAgent: true, passwordHash: agentHash },
  });

  // RN-02: la cuenta de Sofía queda inactiva para verificar login, token y asignación.
  const previousDemoBugs = await prisma.bug.findMany({
    where: { OR: [{ title: { startsWith: 'Demo: ' } }, { title: { in: plantedBugs.map(({ title }) => title) } }] },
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

  for (const plantedBug of plantedBugs) {
    await prisma.bug.create({
      data: {
        title: plantedBug.title,
        description: plantedBug.description,
        stepsToReproduce: plantedBug.stepsToReproduce,
        status: 'ABIERTO',
        priority: plantedBug.priority,
        reporterId: admin.id,
        assigneeId: null,
        closedAt: null,
      },
    });
  }
  return { admin, developers, agent, plantedBugTitles: plantedBugs.map(({ title }) => title) };
}

async function main() {
  try {
    await seedDemoData();
    process.stdout.write('Seed listo: 1 ADMIN, 3 DEVELOPER humanos, 1 Agente IA y 23 bugs de demostración.\n');
  } catch (error: unknown) {
    process.stderr.write(`${String(error)}\n`);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) void main();
