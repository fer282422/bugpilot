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
  post: (url: string) => request(app).post(url).set('Authorization', `Bearer ${token}`),
});

describe('GET /api/bugs/:id/comments', () => {
  it('returns comments in chronological order with public author fields', async () => {
    const bug = await makeBug(admin.id);
    await prisma.comment.createMany({
      data: [
        { bugId: bug.id, authorId: admin.id, body: 'Second', createdAt: new Date('2026-01-02T00:00:00Z') },
        { bugId: bug.id, authorId: dev.id, body: 'First', createdAt: new Date('2026-01-01T00:00:00Z') },
      ],
    });
    const response = await withToken(devToken).get(`/api/bugs/${bug.id}/comments`).expect(200);
    expect(response.body.map((comment: { body: string }) => comment.body)).toEqual(['First', 'Second']);
    expect(response.body[0].author).toMatchObject({ id: dev.id, name: 'Ana' });
    expect(response.body[0].author.isAgent).toBe(false);
    expect(response.body[0].author.passwordHash).toBeUndefined();
  });

  it('returns an empty list, validates ids, rejects unknown bugs, and requires authentication', async () => {
    const bug = await makeBug(admin.id, { status: 'CERRADO', closedAt: new Date() });
    expect((await withToken(adminToken).get(`/api/bugs/${bug.id}/comments`).expect(200)).body).toEqual([]);
    expect((await withToken(adminToken).get('/api/bugs/abc/comments').expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await withToken(adminToken).get('/api/bugs/9999/comments').expect(404)).body.error.code).toBe('NOT_FOUND');
    expect((await request(app).get(`/api/bugs/${bug.id}/comments`).expect(401)).body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('POST /api/bugs/:id/comments', () => {
  it('adds a trimmed immutable comment from any authenticated user', async () => {
    const bug = await makeBug(admin.id, { assigneeId: admin.id });
    const response = await withToken(devToken)
      .post(`/api/bugs/${bug.id}/comments`)
      .send({ body: '  Reproduced on Chrome 131.  ' })
      .expect(201);
    expect(response.body).toMatchObject({
      bugId: bug.id,
      body: 'Reproduced on Chrome 131.',
      author: { id: dev.id, name: 'Ana' },
    });
    expect(await prisma.bugHistory.count({ where: { bugId: bug.id } })).toBe(0);
    expect((await withToken(adminToken).get(`/api/bugs/${bug.id}/comments`).expect(200)).body).toHaveLength(1);
  });

  it('accepts one and 2000 characters, and rejects empty, oversized, or extra fields', async () => {
    const bug = await makeBug(admin.id);
    await withToken(devToken).post(`/api/bugs/${bug.id}/comments`).send({ body: 'x' }).expect(201);
    await withToken(devToken).post(`/api/bugs/${bug.id}/comments`).send({ body: 'x'.repeat(2000) }).expect(201);
    for (const body of [{ body: '' }, { body: '   ' }, { body: 'x'.repeat(2001) }, { body: 'valid', extra: true }]) {
      expect((await withToken(devToken).post(`/api/bugs/${bug.id}/comments`).send(body).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rejects comments on closed or missing bugs and unauthenticated requests', async () => {
    const closed = await makeBug(admin.id, { status: 'CERRADO', closedAt: new Date() });
    expect((await withToken(devToken).post(`/api/bugs/${closed.id}/comments`).send({ body: 'No.' }).expect(409)).body.error.code).toBe('BUG_CLOSED');
    expect((await withToken(devToken).post('/api/bugs/9999/comments').send({ body: 'Missing.' }).expect(404)).body.error.code).toBe('NOT_FOUND');
    expect((await request(app).post(`/api/bugs/${closed.id}/comments`).send({ body: 'No.' }).expect(401)).body.error.code).toBe('UNAUTHORIZED');
  });

  it('limits agent comments to bugs assigned to the agent and identifies its public author', async () => {
    const assigned = await makeBug(admin.id, { assigneeId: agent.id });
    const response = await withToken(agentToken).post(`/api/bugs/${assigned.id}/comments`).send({ body: 'Diagnóstico y revisión de seguridad completados.' }).expect(201);
    expect(response.body.author).toMatchObject({ id: agent.id, isAgent: true });
    const otherBug = await makeBug(admin.id, { assigneeId: dev.id });
    expect((await withToken(agentToken).post(`/api/bugs/${otherBug.id}/comments`).send({ body: 'Comentario no autorizado.' }).expect(403)).body.error.code).toBe('FORBIDDEN');
    const unassigned = await makeBug(admin.id);
    expect((await withToken(agentToken).post(`/api/bugs/${unassigned.id}/comments`).send({ body: 'Comentario no autorizado.' }).expect(403)).body.error.code).toBe('FORBIDDEN');
  });
});
