import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { prisma } from '../../config/prisma';
import { makeBug, makeUser, resetDatabase, tokenFor } from '../fixtures';

let admin: Awaited<ReturnType<typeof makeUser>>;
let dev: Awaited<ReturnType<typeof makeUser>>;
let other: Awaited<ReturnType<typeof makeUser>>;
let agent: Awaited<ReturnType<typeof makeUser>>;
let adminToken: string;
let devToken: string;
let agentToken: string;

beforeAll(async () => prisma.$connect());
beforeEach(async () => {
  await resetDatabase();
  admin = await makeUser({ name: 'Admin', email: 'admin@bugpilot.dev', role: 'ADMIN' });
  dev = await makeUser({ name: 'Ana', email: 'ana@bugpilot.dev' });
  other = await makeUser({ name: 'Luis', email: 'luis@bugpilot.dev' });
  agent = await makeUser({ name: 'Agente IA', email: 'agent@bugpilot.dev', isAgent: true });
  adminToken = tokenFor(admin);
  devToken = tokenFor(dev);
  agentToken = tokenFor(agent);
});
afterAll(async () => prisma.$disconnect());

const withToken = (token: string) => ({
  patch: (url: string) => request(app).patch(url).set('Authorization', `Bearer ${token}`),
});

describe('PATCH /api/bugs/:id/status', () => {
  it('lets an assigned developer move ABIERTO -> EN_PROGRESO -> RESUELTO', async () => {
    const bug = await makeBug(admin.id, { assigneeId: dev.id });
    await withToken(devToken).patch(`/api/bugs/${bug.id}/status`).send({ status: 'EN_PROGRESO' }).expect(200);
    const resolved = await withToken(devToken)
      .patch(`/api/bugs/${bug.id}/status`)
      .send({ status: 'RESUELTO' })
      .expect(200);
    expect(resolved.body.status).toBe('RESUELTO');
    expect(await prisma.bugHistory.count({ where: { bugId: bug.id, field: 'status' } })).toBe(2);
  });

  it('lets the assigned agent start and resolve a bug but never close it', async () => {
    const bug = await makeBug(admin.id, { assigneeId: agent.id });
    await withToken(agentToken).patch(`/api/bugs/${bug.id}/status`).send({ status: 'EN_PROGRESO' }).expect(200);
    const resolved = await withToken(agentToken)
      .patch(`/api/bugs/${bug.id}/status`)
      .send({ status: 'RESUELTO' })
      .expect(200);
    expect(resolved.body.status).toBe('RESUELTO');
    expect(await prisma.bugHistory.findMany({ where: { bugId: bug.id } })).toMatchObject([
      { userId: agent.id, oldValue: 'ABIERTO', newValue: 'EN_PROGRESO' },
      { userId: agent.id, oldValue: 'EN_PROGRESO', newValue: 'RESUELTO' },
    ]);
    expect((await withToken(agentToken).patch(`/api/bugs/${bug.id}/status`).send({ status: 'CERRADO' }).expect(403)).body.error.code).toBe('FORBIDDEN');
    await withToken(adminToken).patch(`/api/bugs/${bug.id}/status`).send({ status: 'CERRADO' }).expect(200);
  });

  it('blocks the agent from changing bugs assigned to another user or reopening resolved bugs', async () => {
    const elsewhere = await makeBug(admin.id, { assigneeId: dev.id });
    expect((await withToken(agentToken).patch(`/api/bugs/${elsewhere.id}/status`).send({ status: 'EN_PROGRESO' }).expect(403)).body.error.code).toBe('FORBIDDEN');
    const resolved = await makeBug(admin.id, { status: 'RESUELTO', assigneeId: agent.id });
    expect((await withToken(agentToken).patch(`/api/bugs/${resolved.id}/status`).send({ status: 'EN_PROGRESO' }).expect(403)).body.error.code).toBe('FORBIDDEN');
  });

  it('allows rejecting a solution with a comment and stores the history and comment', async () => {
    const bug = await makeBug(admin.id, { status: 'RESUELTO', assigneeId: dev.id });
    await withToken(devToken)
      .patch(`/api/bugs/${bug.id}/status`)
      .send({ status: 'EN_PROGRESO', comment: 'The fix fails on Firefox' })
      .expect(200);
    expect(await prisma.comment.findFirst({ where: { bugId: bug.id } })).toMatchObject({
      body: 'The fix fails on Firefox',
      authorId: dev.id,
    });
    expect(await prisma.bugHistory.findFirst({ where: { bugId: bug.id } })).toMatchObject({
      field: 'status',
      oldValue: 'RESUELTO',
      newValue: 'EN_PROGRESO',
    });
  });

  it('closes a resolved bug without a comment and requires a reason for direct closure', async () => {
    const resolved = await makeBug(admin.id, { status: 'RESUELTO', assigneeId: dev.id });
    const closed = await withToken(adminToken)
      .patch(`/api/bugs/${resolved.id}/status`)
      .send({ status: 'CERRADO' })
      .expect(200);
    expect(closed.body.closedAt).toBeTruthy();
    const open = await makeBug(admin.id);
    expect((await withToken(adminToken).patch(`/api/bugs/${open.id}/status`).send({ status: 'CERRADO' }).expect(400)).body.error.code).toBe('COMMENT_REQUIRED');
    await withToken(adminToken)
      .patch(`/api/bugs/${open.id}/status`)
      .send({ status: 'CERRADO', comment: 'No se arreglará: comportamiento esperado' })
      .expect(200);
    expect(await prisma.comment.findFirst({ where: { bugId: open.id } })).toMatchObject({
      body: 'No se arreglará: comportamiento esperado',
      authorId: admin.id,
    });
  });

  it('closes an in-progress bug with a reason', async () => {
    const inProgress = await makeBug(admin.id, { status: 'EN_PROGRESO', assigneeId: dev.id });
    const closed = await withToken(adminToken)
      .patch(`/api/bugs/${inProgress.id}/status`)
      .send({ status: 'CERRADO', comment: 'No se corregirá en esta versión' })
      .expect(200);
    expect(closed.body).toMatchObject({ status: 'CERRADO' });
    expect(closed.body.closedAt).toBeTruthy();
    expect(await prisma.comment.findFirst({ where: { bugId: inProgress.id } })).toMatchObject({
      body: 'No se corregirá en esta versión',
      authorId: admin.id,
    });

  });

  it('requires a reason to close an in-progress bug', async () => {
    const withoutReason = await makeBug(admin.id, { status: 'EN_PROGRESO', assigneeId: dev.id });
    const response = await withToken(adminToken)
      .patch(`/api/bugs/${withoutReason.id}/status`)
      .send({ status: 'CERRADO' })
      .expect(400);
    expect(response.body.error.code).toBe('COMMENT_REQUIRED');
    expect((await prisma.bug.findUniqueOrThrow({ where: { id: withoutReason.id } })).status).toBe('EN_PROGRESO');
  });

  it('forbids a developer from reopening a closed bug', async () => {
    const closed = await makeBug(admin.id, { status: 'CERRADO', closedAt: new Date(), assigneeId: dev.id });
    const response = await withToken(devToken)
      .patch(`/api/bugs/${closed.id}/status`)
      .send({ status: 'ABIERTO' })
      .expect(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('reopens while clearing closedAt and preserving the assignee', async () => {
    const closed = await makeBug(admin.id, {
      status: 'CERRADO',
      assigneeId: dev.id,
      closedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    const response = await withToken(adminToken)
      .patch(`/api/bugs/${closed.id}/status`)
      .send({ status: 'ABIERTO' })
      .expect(200);
    expect(response.body).toMatchObject({ status: 'ABIERTO', closedAt: null, assignee: { id: dev.id } });
  });

  it('follows the approved error order: 404, invalid transition, assignee, permission, comment', async () => {
    expect((await withToken(adminToken).patch('/api/bugs/9999/status').send({ status: 'RESUELTO' }).expect(404)).body.error.code).toBe('NOT_FOUND');
    const openUnassigned = await makeBug(admin.id);
    expect((await withToken(devToken).patch(`/api/bugs/${openUnassigned.id}/status`).send({ status: 'RESUELTO' }).expect(409)).body.error.code).toBe('INVALID_TRANSITION');
    expect((await withToken(devToken).patch(`/api/bugs/${openUnassigned.id}/status`).send({ status: 'EN_PROGRESO' }).expect(409)).body.error.code).toBe('ASSIGNEE_REQUIRED');
    const assignedElsewhere = await makeBug(admin.id, { assigneeId: other.id });
    expect((await withToken(devToken).patch(`/api/bugs/${assignedElsewhere.id}/status`).send({ status: 'EN_PROGRESO' }).expect(403)).body.error.code).toBe('FORBIDDEN');
    const resolved = await makeBug(admin.id, { status: 'RESUELTO', assigneeId: dev.id });
    expect((await withToken(devToken).patch(`/api/bugs/${resolved.id}/status`).send({ status: 'CERRADO' }).expect(403)).body.error.code).toBe('FORBIDDEN');
    expect((await withToken(adminToken).patch(`/api/bugs/${openUnassigned.id}/status`).send({ status: 'CERRADO' }).expect(400)).body.error.code).toBe('COMMENT_REQUIRED');
  });

  it('validates ids and bodies and requires authentication', async () => {
    expect((await withToken(adminToken).patch('/api/bugs/abc/status').send({ status: 'EN_PROGRESO' }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    const bug = await makeBug(admin.id);
    expect((await withToken(adminToken).patch(`/api/bugs/${bug.id}/status`).send({ status: 'TERMINADO' }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await withToken(adminToken).patch(`/api/bugs/${bug.id}/status`).send({ status: 'EN_PROGRESO', comment: 'x'.repeat(2001) }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await request(app).patch(`/api/bugs/${bug.id}/status`).send({ status: 'EN_PROGRESO' }).expect(401)).body.error.code).toBe('UNAUTHORIZED');
  });
});
