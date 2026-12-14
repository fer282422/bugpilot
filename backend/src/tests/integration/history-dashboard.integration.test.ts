import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { prisma } from '../../config/prisma';
import { makeBug, makeUser, resetDatabase, tokenFor } from '../fixtures';

let admin: Awaited<ReturnType<typeof makeUser>>;
let dev: Awaited<ReturnType<typeof makeUser>>;
let agent: Awaited<ReturnType<typeof makeUser>>;
let adminToken: string;
let devToken: string;
let agentToken: string;

beforeAll(async () => prisma.$connect());
beforeEach(async () => {
  await resetDatabase();
  admin = await makeUser({ name: 'Admin', email: 'admin@bugpilot.dev', role: 'ADMIN' });
  dev = await makeUser({ name: 'Ana', email: 'ana@bugpilot.dev' });
  agent = await makeUser({ name: 'Agente IA', email: 'agent@bugpilot.dev', isAgent: true });
  adminToken = tokenFor(admin);
  devToken = tokenFor(dev);
  agentToken = tokenFor(agent);
});
afterAll(async () => prisma.$disconnect());

const withToken = (token: string) => ({
  get: (url: string) => request(app).get(url).set('Authorization', `Bearer ${token}`),
  patch: (url: string) => request(app).patch(url).set('Authorization', `Bearer ${token}`),
});

describe('GET /api/bugs/:id/history', () => {
  it('returns immutable history in chronological order with the public actor', async () => {
    const bug = await makeBug(admin.id);
    const at = new Date('2026-02-01T12:00:00.000Z');
    await prisma.bugHistory.createMany({
      data: [
        { bugId: bug.id, userId: dev.id, field: 'status', oldValue: 'ABIERTO', newValue: 'EN_PROGRESO', createdAt: at },
        { bugId: bug.id, userId: admin.id, field: 'stepsToReproduce', oldValue: null, newValue: 'Click save', createdAt: at },
      ],
    });
    const response = await withToken(devToken).get(`/api/bugs/${bug.id}/history`).expect(200);
    expect(response.body.map((entry: { field: string }) => entry.field)).toEqual(['status', 'stepsToReproduce']);
    expect(response.body[0].user).toMatchObject({ id: dev.id, name: 'Ana' });
    expect(response.body[0].user.isAgent).toBe(false);
    expect(response.body[0].user.passwordHash).toBeUndefined();
    expect((await withToken(adminToken).patch(`/api/bugs/${bug.id}/history`).send({}).expect(404)).body.error.code).toBe('NOT_FOUND');
  });

  it('returns empty history and handles invalid, missing, and unauthenticated requests', async () => {
    const bug = await makeBug(admin.id);
    expect((await withToken(adminToken).get(`/api/bugs/${bug.id}/history`).expect(200)).body).toEqual([]);
    expect((await withToken(adminToken).get('/api/bugs/abc/history').expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await withToken(adminToken).get('/api/bugs/9999/history').expect(404)).body.error.code).toBe('NOT_FOUND');
    expect((await request(app).get(`/api/bugs/${bug.id}/history`).expect(401)).body.error.code).toBe('UNAUTHORIZED');
  });

  it('exposes the agent identity on public history actors', async () => {
    const bug = await makeBug(admin.id);
    await prisma.bugHistory.create({ data: { bugId: bug.id, userId: agent.id, field: 'status', oldValue: 'ABIERTO', newValue: 'EN_PROGRESO' } });
    const response = await withToken(agentToken).get(`/api/bugs/${bug.id}/history`).expect(200);
    expect(response.body[0].user).toMatchObject({ id: agent.id, isAgent: true });
  });
});

describe('GET /api/dashboard/summary', () => {
  it('returns full counts, open criticals, assigned-to-me, and five recent bugs', async () => {
    await makeBug(admin.id, { title: 'Open critical', priority: 'CRITICA', assigneeId: dev.id });
    await makeBug(admin.id, { title: 'In progress critical', status: 'EN_PROGRESO', priority: 'CRITICA', assigneeId: dev.id });
    await makeBug(admin.id, { title: 'Resolved high', status: 'RESUELTO', priority: 'ALTA', assigneeId: dev.id });
    await makeBug(admin.id, { title: 'Closed critical', status: 'CERRADO', priority: 'CRITICA', closedAt: new Date(), assigneeId: dev.id });
    for (let index = 0; index < 4; index += 1) {
      await makeBug(admin.id, { title: `Other ${index}`, priority: 'BAJA' });
    }
    const summary = await withToken(devToken).get('/api/dashboard/summary').expect(200);
    expect(summary.body).toMatchObject({
      total: 8,
      byStatus: { ABIERTO: 5, EN_PROGRESO: 1, RESUELTO: 1, CERRADO: 1 },
      byPriority: { BAJA: 4, MEDIA: 0, ALTA: 1, CRITICA: 3 },
      openCritical: 2,
      assignedToMe: 3,
    });
    expect(summary.body.recent).toHaveLength(5);
    expect(summary.body.recent[0].title).toBe('Other 3');
    expect((await withToken(adminToken).get('/api/dashboard/summary').expect(200)).body.assignedToMe).toBe(0);
  });

  it('returns all zero-valued status and priority keys and requires authentication', async () => {
    const summary = await withToken(adminToken).get('/api/dashboard/summary').expect(200);
    expect(summary.body).toMatchObject({
      total: 0,
      byStatus: { ABIERTO: 0, EN_PROGRESO: 0, RESUELTO: 0, CERRADO: 0 },
      byPriority: { BAJA: 0, MEDIA: 0, ALTA: 0, CRITICA: 0 },
      openCritical: 0,
      assignedToMe: 0,
      recent: [],
    });
    expect((await request(app).get('/api/dashboard/summary').expect(401)).body.error.code).toBe('UNAUTHORIZED');
  });
});
