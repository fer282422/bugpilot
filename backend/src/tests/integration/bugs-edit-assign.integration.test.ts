import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { prisma } from '../../config/prisma';
import { makeBug, makeUser, resetDatabase, tokenFor } from '../fixtures';

let admin: Awaited<ReturnType<typeof makeUser>>;
let reporter: Awaited<ReturnType<typeof makeUser>>;
let otherDev: Awaited<ReturnType<typeof makeUser>>;
let inactive: Awaited<ReturnType<typeof makeUser>>;
let adminToken: string;
let reporterToken: string;
let otherToken: string;

beforeAll(async () => prisma.$connect());
beforeEach(async () => {
  await resetDatabase();
  admin = await makeUser({ name: 'Admin', email: 'admin@bugpilot.dev', role: 'ADMIN' });
  reporter = await makeUser({ name: 'Reporter', email: 'reporter@bugpilot.dev' });
  otherDev = await makeUser({ name: 'Other', email: 'other@bugpilot.dev' });
  inactive = await makeUser({ name: 'Inactive', email: 'inactive@bugpilot.dev', active: false });
  adminToken = tokenFor(admin);
  reporterToken = tokenFor(reporter);
  otherToken = tokenFor(otherDev);
});
afterAll(async () => prisma.$disconnect());

const withToken = (token: string) => ({
  patch: (url: string) => request(app).patch(url).set('Authorization', `Bearer ${token}`),
});

describe('PATCH /api/bugs/:id', () => {
  it('updates changed fields and creates history for title, description, priority, and steps', async () => {
    const bug = await makeBug(reporter.id, { stepsToReproduce: 'Old steps' });
    const response = await withToken(adminToken)
      .patch(`/api/bugs/${bug.id}`)
      .send({ title: 'Updated title', description: 'A new detailed description for this bug.', priority: 'CRITICA', stepsToReproduce: 'New steps' })
      .expect(200);
    expect(response.body).toMatchObject({
      title: 'Updated title',
      priority: 'CRITICA',
      stepsToReproduce: 'New steps',
      reporter: { id: reporter.id },
    });
    const history = await prisma.bugHistory.findMany({ where: { bugId: bug.id } });
    expect(history.map((entry) => entry.field).sort()).toEqual(
      ['title', 'description', 'priority', 'stepsToReproduce'].sort(),
    );
    const stepsEntry = history.find((entry) => entry.field === 'stepsToReproduce');
    expect(stepsEntry).toMatchObject({ oldValue: 'Old steps', newValue: 'New steps', userId: admin.id });
    await withToken(reporterToken).patch(`/api/bugs/${bug.id}`).send({ title: 'Updated title' }).expect(200);
    expect(await prisma.bugHistory.count({ where: { bugId: bug.id } })).toBe(4);
  });

  it('enforces developer ownership and priority permissions before reporting closed bugs', async () => {
    const owned = await makeBug(reporter.id);
    expect((await withToken(otherToken).patch(`/api/bugs/${owned.id}`).send({ title: 'Other title' }).expect(403)).body.error.code).toBe('FORBIDDEN');
    expect((await withToken(reporterToken).patch(`/api/bugs/${owned.id}`).send({ priority: 'ALTA' }).expect(403)).body.error.code).toBe('FORBIDDEN');
    expect(await prisma.bugHistory.count({ where: { bugId: owned.id } })).toBe(0);
    const closed = await makeBug(reporter.id, { status: 'CERRADO', closedAt: new Date() });
    expect((await withToken(adminToken).patch(`/api/bugs/${closed.id}`).send({ title: 'Closed title' }).expect(409)).body.error.code).toBe('BUG_CLOSED');
  });

  it('returns validation, authentication, and not-found errors', async () => {
    const bug = await makeBug(reporter.id);
    expect((await withToken(reporterToken).patch(`/api/bugs/${bug.id}`).send({}).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await withToken(reporterToken).patch(`/api/bugs/${bug.id}`).send({ title: 'tiny' }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await withToken(adminToken).patch('/api/bugs/abc').send({ title: 'Valid title' }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await withToken(adminToken).patch('/api/bugs/9999').send({ title: 'Valid title' }).expect(404)).body.error.code).toBe('NOT_FOUND');
    expect((await request(app).patch(`/api/bugs/${bug.id}`).send({ title: 'Valid title' }).expect(401)).body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('PATCH /api/bugs/:id/assign', () => {
  it('assigns, reassigns, and unassigns open bugs with accurate history', async () => {
    const bug = await makeBug(reporter.id);
    await withToken(adminToken).patch(`/api/bugs/${bug.id}/assign`).send({ assigneeId: reporter.id }).expect(200);
    await withToken(adminToken).patch(`/api/bugs/${bug.id}/assign`).send({ assigneeId: otherDev.id }).expect(200);
    await withToken(adminToken).patch(`/api/bugs/${bug.id}/assign`).send({ assigneeId: null }).expect(200);
    const history = await prisma.bugHistory.findMany({ where: { bugId: bug.id }, orderBy: { id: 'asc' } });
    expect(history.map(({ oldValue, newValue }) => [oldValue, newValue])).toEqual([
      [null, String(reporter.id)],
      [String(reporter.id), String(otherDev.id)],
      [String(otherDev.id), null],
    ]);
    await withToken(adminToken).patch(`/api/bugs/${bug.id}/assign`).send({ assigneeId: null }).expect(200);
    expect(await prisma.bugHistory.count({ where: { bugId: bug.id } })).toBe(3);
  });

  it('returns exact role, input, target, and state errors', async () => {
    const bug = await makeBug(reporter.id);
    expect((await withToken(otherToken).patch(`/api/bugs/${bug.id}/assign`).send({}).expect(403)).body.error.code).toBe('FORBIDDEN');
    expect((await withToken(adminToken).patch(`/api/bugs/${bug.id}/assign`).send({}).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await withToken(adminToken).patch(`/api/bugs/${bug.id}/assign`).send({ assigneeId: String(otherDev.id) }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await withToken(adminToken).patch(`/api/bugs/${bug.id}/assign`).send({ assigneeId: 9999 }).expect(404)).body.error.code).toBe('NOT_FOUND');
    expect((await withToken(adminToken).patch(`/api/bugs/${bug.id}/assign`).send({ assigneeId: inactive.id }).expect(409)).body.error.code).toBe('ASSIGNEE_INACTIVE');
    const inProgress = await makeBug(reporter.id, { status: 'EN_PROGRESO', assigneeId: reporter.id });
    expect((await withToken(adminToken).patch(`/api/bugs/${inProgress.id}/assign`).send({ assigneeId: null }).expect(409)).body.error.code).toBe('ASSIGNEE_REQUIRED');
    const closed = await makeBug(reporter.id, { status: 'CERRADO', closedAt: new Date() });
    expect((await withToken(adminToken).patch(`/api/bugs/${closed.id}/assign`).send({ assigneeId: 9999 }).expect(409)).body.error.code).toBe('BUG_CLOSED');
    expect((await withToken(adminToken).patch('/api/bugs/9999/assign').send({ assigneeId: reporter.id }).expect(404)).body.error.code).toBe('NOT_FOUND');
    expect((await withToken(adminToken).patch('/api/bugs/abc/assign').send({ assigneeId: reporter.id }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await request(app).patch(`/api/bugs/${bug.id}/assign`).send({ assigneeId: reporter.id }).expect(401)).body.error.code).toBe('UNAUTHORIZED');
  });
});
