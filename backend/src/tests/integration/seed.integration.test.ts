import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { prisma } from '../../config/prisma';
import { resetDatabase } from '../fixtures';
import { main as seed } from '../../../prisma/seed';

const demoCredentials: { email: string; password: string; active: boolean; clientHeader?: string }[] = [
  { email: 'admin@bugpilot.dev', password: 'Admin123!', active: true },
  { email: 'ana@bugpilot.dev', password: 'Dev12345!', active: true },
  { email: 'luis@bugpilot.dev', password: 'Dev12345!', active: true },
  { email: 'sofia@bugpilot.dev', password: 'Dev12345!', active: false },
  { email: 'triage-bot@bugpilot.dev', password: 'Triage123!', active: true },
  { email: 'tienda@bugpilot.dev', password: 'Tienda123!', active: true },
  { email: 'agente-ia@bugpilot.dev', password: 'Agent123!', active: true, clientHeader: 'agent-worker' },
];

async function getCounts() {
  const [users, bugs, comments, histories] = await Promise.all([
    prisma.user.count(),
    prisma.bug.count(),
    prisma.comment.count(),
    prisma.bugHistory.count(),
  ]);
  return { users, bugs, comments, histories };
}

beforeAll(async () => prisma.$connect());
beforeEach(resetDatabase);
afterEach(resetDatabase);
afterAll(async () => prisma.$disconnect());

describe('seed de demostración', () => {
  it('es idempotente, permite autenticar cuentas activas y conserva el historial', async () => {
    await seed();
    const firstCounts = await getCounts();
    await seed();
    expect(await getCounts()).toEqual(firstCounts);

    expect(firstCounts.users).toBe(demoCredentials.length);
    expect(firstCounts.bugs).toBe(25);
    const users = await prisma.user.findMany({ orderBy: { email: 'asc' } });
    for (const demo of demoCredentials) {
      const user = users.find(({ email }) => email === demo.email);
      expect(user).toBeDefined();
      expect(user?.active).toBe(demo.active);
      expect(await bcrypt.compare(demo.password, user?.passwordHash ?? '')).toBe(true);

      const loginRequest = request(app).post('/api/auth/login');
      if (demo.clientHeader) loginRequest.set('X-BugPilot-Client', demo.clientHeader);
      const login = await loginRequest.send({ email: demo.email, password: demo.password });
      expect(login.status).toBe(demo.active ? 200 : 403);
      if (demo.active) expect(login.body.token).toEqual(expect.any(String));
    }

    const [openCount, openUnassigned] = await Promise.all([
      prisma.bug.count({ where: { status: 'ABIERTO' } }),
      prisma.bug.count({ where: { status: 'ABIERTO', assigneeId: null } }),
    ]);
    expect(openUnassigned).toBe(8);

    const nonOpenBugs = await prisma.bug.findMany({
      where: { status: { not: 'ABIERTO' } },
      include: { history: { where: { field: 'status' }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } },
    });
    expect(nonOpenBugs.length).toBe(firstCounts.bugs - openCount);
    for (const bug of nonOpenBugs) {
      let previousStatus = 'ABIERTO';
      expect(bug.history.length).toBeGreaterThan(0);
      for (const entry of bug.history) {
        expect(entry.oldValue).toBe(previousStatus);
        const validNextStatuses: Record<string, string[]> = {
          ABIERTO: ['EN_PROGRESO'],
          EN_PROGRESO: ['RESUELTO'],
          RESUELTO: ['CERRADO'],
          CERRADO: [],
        };
        expect(validNextStatuses[previousStatus]).toContain(entry.newValue);
        previousStatus = entry.newValue ?? '';
      }
      expect(previousStatus).toBe(bug.status);
    }
  });
});
