import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { prisma } from '../../config/prisma';
import { makeBug, makeUser, resetDatabase, tokenFor } from '../fixtures';

let adminId: number;
let developerId: number;
let agent: Awaited<ReturnType<typeof makeUser>>;
let adminToken: string;
let developerToken: string;
let agentToken: string;

beforeAll(async () => prisma.$connect());
beforeEach(async () => {
  await resetDatabase();
  const admin = await makeUser({ name: 'Admin', role: 'ADMIN', email: 'admin@bugpilot.dev' });
  const developer = await makeUser({ name: 'Ana', email: 'ana@bugpilot.dev' });
  agent = await makeUser({ name: 'Agente IA', email: 'agent@bugpilot.dev', isAgent: true });
  adminId = admin.id;
  developerId = developer.id;
  adminToken = tokenFor(admin);
  developerToken = tokenFor(developer);
  agentToken = tokenFor(agent);
});
afterAll(async () => prisma.$disconnect());

const withToken = (token: string) => ({
  get: (url: string) => request(app).get(url).set('Authorization', `Bearer ${token}`),
  post: (url: string) => request(app).post(url).set('Authorization', `Bearer ${token}`),
});

describe('GET /api/bugs', () => {
  it('returns default pagination, public references, and combines filters', async () => {
    const assigned = await makeBug(adminId, {
      title: 'Error al guardar factura',
      description: 'La factura no se guarda al pulsar el botón.',
      priority: 'CRITICA',
      assigneeId: developerId,
    });
    for (let index = 0; index < 11; index += 1) {
      await makeBug(adminId, { title: `Other bug ${index}` });
    }
    const firstPage = await withToken(developerToken).get('/api/bugs').expect(200);
    expect(firstPage.body).toMatchObject({ page: 1, pageSize: 10, total: 12 });
    expect(firstPage.body.data).toHaveLength(10);
    expect(firstPage.body.data[0].reporter).toMatchObject({ id: adminId, name: 'Admin' });
    const found = await withToken(developerToken)
      .get('/api/bugs?q=FACTURA&priority=CRITICA&assigneeId=' + developerId)
      .expect(200);
    expect(found.body).toMatchObject({ total: 1 });
    expect(found.body.data[0].id).toBe(assigned.id);
    expect(found.body.data[0].assignee.name).toBe('Ana');
    expect((await withToken(developerToken).get('/api/bugs?page=3&pageSize=5').expect(200)).body.data).toHaveLength(2);
    expect((await withToken(developerToken).get('/api/bugs?page=4&pageSize=5').expect(200)).body.total).toBe(12);
    const agentBug = await makeBug(adminId, { assigneeId: agent.id });
    const agentAssignee = await withToken(developerToken).get(`/api/bugs/${agentBug.id}`).expect(200);
    expect(agentAssignee.body.assignee).toMatchObject({ id: agent.id, isAgent: true });
  });

  it('supports each sort direction and rejects invalid filters or unauthenticated requests', async () => {
    await makeBug(adminId, { status: 'RESUELTO', priority: 'ALTA' });
    const sorted = await withToken(adminToken).get('/api/bugs?sort=createdAt').expect(200);
    expect(sorted.body.data).toHaveLength(1);
    for (const query of ['?status=PENDIENTE', '?pageSize=0', '?pageSize=101', '?sort=priority', '?q=']) {
      expect((await withToken(adminToken).get(`/api/bugs${query}`).expect(400)).body.error.code).toBe(
        'VALIDATION_ERROR',
      );
    }
    expect((await request(app).get('/api/bugs').expect(401)).body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('POST /api/bugs', () => {
  it('creates a bug with server-owned state and reporter and no initial history', async () => {
    const response = await withToken(developerToken)
      .post('/api/bugs')
      .send({
        title: '  Button does nothing  ',
        description: '  Clicking save has no effect on the profile.  ',
        priority: 'ALTA',
      })
      .expect(201);
    expect(response.body).toMatchObject({
      title: 'Button does nothing',
      description: 'Clicking save has no effect on the profile.',
      status: 'ABIERTO',
      priority: 'ALTA',
      reporter: { id: developerId },
      assignee: null,
      closedAt: null,
      stepsToReproduce: null,
    });
    expect(await prisma.bugHistory.count({ where: { bugId: response.body.id } })).toBe(0);
  });

  it('rejects invalid or unknown fields and requires authentication', async () => {
    const invalid = await withToken(adminToken)
      .post('/api/bugs')
      .send({ title: 'tiny', description: 'short', priority: 'URGENTE' })
      .expect(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    expect(
      (await withToken(adminToken)
        .post('/api/bugs')
        .send({ title: 'A valid title', description: 'A sufficiently long description.', priority: 'BAJA', status: 'CERRADO' })
        .expect(400)).body.error.code,
    ).toBe('VALIDATION_ERROR');
    expect((await request(app).post('/api/bugs').send({}).expect(401)).body.error.code).toBe(
      'UNAUTHORIZED',
    );
  });

  it('prevents the agent from creating or editing bugs', async () => {
    expect((await withToken(agentToken).post('/api/bugs').send({ title: 'Valid bug title', description: 'A sufficiently long description for a bug.', priority: 'ALTA' }).expect(403)).body.error.code).toBe('FORBIDDEN');
    const bug = await makeBug(adminId, { assigneeId: agent.id });
    expect((await request(app).patch(`/api/bugs/${bug.id}`).set('Authorization', `Bearer ${agentToken}`).send({ priority: 'CRITICA' }).expect(403)).body.error.code).toBe('FORBIDDEN');
  });
});

describe('GET /api/bugs/:id', () => {
  it('returns a bug detail and validates ids and existence', async () => {
    const bug = await makeBug(adminId, { assigneeId: developerId, stepsToReproduce: 'Click save' });
    const response = await withToken(developerToken).get(`/api/bugs/${bug.id}`).expect(200);
    expect(response.body).toMatchObject({
      description: 'A sufficiently long description for the bug.',
      stepsToReproduce: 'Click save',
      reporter: { id: adminId },
      assignee: { id: developerId },
    });
    expect((await withToken(developerToken).get('/api/bugs/abc').expect(400)).body.error.code).toBe(
      'VALIDATION_ERROR',
    );
    expect((await withToken(developerToken).get('/api/bugs/9999').expect(404)).body.error.code).toBe(
      'NOT_FOUND',
    );
    expect((await request(app).get(`/api/bugs/${bug.id}`).expect(401)).body.error.code).toBe(
      'UNAUTHORIZED',
    );
  });
});
