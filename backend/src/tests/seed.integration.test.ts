import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../config/prisma';
import { seedDemoData } from '../../prisma/seed';
import { resetDatabase } from './fixtures';

const expectedPlantedBugs = [
  {
    title: 'El cupón de bienvenida se aplica dos veces al total del carrito',
    description:
      'Al consultar el total con el cupón BIENVENIDA10, el descuento del 10% se aplica dos veces y el redondeo no coincide con una sola aplicación monetaria a dos decimales. Para un subtotal de USD 5.83, el total esperado es USD 5.25, pero la API devuelve un monto menor.',
    stepsToReproduce:
      '1. Agregar Café molido (USD 3.33) al carrito.\n2. Agregar Pan artesanal (USD 2.50) al carrito.\n3. Consultar GET /api/cart/total?coupon=BIENVENIDA10.\n4. Comparar el resultado con un descuento único del 10% y redondeo final a dos decimales.',
  },
  {
    title: 'La búsqueda refleja HTML del término sin escapar',
    description:
      'La página de búsqueda inserta directamente en su respuesta HTML el término enviado en q. Un término que contiene etiquetas script se devuelve como marcado ejecutable en lugar de texto escapado.',
    stepsToReproduce:
      '1. Solicitar GET /search?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E.\n2. Revisar el HTML de la respuesta.\n3. Confirmar que el elemento script se devuelve sin escapar.',
  },
  {
    title: 'El endpoint de clientes devuelve datos personales sin autenticación',
    description:
      'GET /api/admin/customers expone nombres, correos y direcciones de clientes sin verificar una sesión administrativa. Cualquier cliente puede consultar esos datos aunque no haya iniciado sesión.',
    stepsToReproduce:
      '1. Omitir la cabecera Authorization.\n2. Solicitar GET /api/admin/customers.\n3. Confirmar que la respuesta contiene nombres, correos y direcciones de clientes.',
  },
];

beforeAll(async () => prisma.$connect());
beforeEach(async () => resetDatabase());
afterAll(async () => prisma.$disconnect());

describe('seed de demostración', () => {
  it('crea el usuario Agente IA y conserva tres bugs plantados idempotentemente', async () => {
    const firstRun = await seedDemoData();
    const agent = await prisma.user.findUniqueOrThrow({ where: { email: 'agente-ia@bugpilot.dev' } });
    expect(agent).toMatchObject({ name: 'Agente IA', role: 'DEVELOPER', isAgent: true, active: true });
    expect(await bcrypt.compare('Agent123!', agent.passwordHash)).toBe(true);

    const store = await prisma.user.findUniqueOrThrow({ where: { email: 'tienda@bugpilot.dev' } });
    expect(store).toMatchObject({
      name: 'Tienda RapiEntrega (reportes)',
      role: 'DEVELOPER',
      isAgent: false,
      active: true,
    });
    expect(await bcrypt.compare('Tienda123!', store.passwordHash)).toBe(true);

    const firstBugs = await prisma.bug.findMany({ where: { title: { in: firstRun.plantedBugTitles } } });
    expect(firstBugs).toHaveLength(3);
    expect(firstBugs.every((bug) => bug.status === 'ABIERTO' && bug.assigneeId === null)).toBe(true);
    for (const expected of expectedPlantedBugs) {
      expect(firstBugs).toContainEqual(expect.objectContaining(expected));
    }

    await seedDemoData();
    expect(await prisma.user.count({ where: { email: 'agente-ia@bugpilot.dev' } })).toBe(1);
    expect(await prisma.bug.count({ where: { title: { in: firstRun.plantedBugTitles } } })).toBe(3);
    expect(await prisma.bug.count({ where: { title: { startsWith: 'Demo: ' } } })).toBe(22);
    expect(await prisma.bug.count()).toBe(25);
  });
});
