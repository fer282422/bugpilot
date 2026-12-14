import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { config } from '../../config/env';
import { prisma } from '../../config/prisma';
import { makeBug, makeUser } from '../fixtures';

let adminId: number;
let developerId: number;
let adminToken: string;
let developerToken: string;

beforeAll(async () => prisma.$connect());
beforeEach(async () => {
  await prisma.bugHistory.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.bug.deleteMany();
  await prisma.user.deleteMany();
  const passwordHash = await bcrypt.hash('TestPass123!', 4);
  const admin = await prisma.user.create({
    data: { name: 'Admin', email: 'admin@bugpilot.dev', passwordHash, role: 'ADMIN' },
  });
  const developer = await prisma.user.create({
    data: { name: 'Developer', email: 'dev@bugpilot.dev', passwordHash, role: 'DEVELOPER' },
  });
  adminId = admin.id;
  developerId = developer.id;
  adminToken = jwt.sign({ sub: String(admin.id) }, config.jwtSecret);
  developerToken = jwt.sign({ sub: String(developer.id) }, config.jwtSecret);
});
afterAll(async () => prisma.$disconnect());

const asAdmin = () => ({
  get: (url: string) => request(app).get(url).set('Authorization', `Bearer ${adminToken}`),
  post: (url: string) => request(app).post(url).set('Authorization', `Bearer ${adminToken}`),
  patch: (url: string) => request(app).patch(url).set('Authorization', `Bearer ${adminToken}`),
});
const asDeveloper = () => ({
  get: (url: string) => request(app).get(url).set('Authorization', `Bearer ${developerToken}`),
  post: (url: string) => request(app).post(url).set('Authorization', `Bearer ${developerToken}`),
  patch: (url: string) => request(app).patch(url).set('Authorization', `Bearer ${developerToken}`),
});

describe('GET /api/users', () => {
  it('lists public fields alphabetically and filters active users', async () => {
    await prisma.user.update({ where: { id: developerId }, data: { active: false } });
    const response = await asAdmin().get('/api/users?active=true').expect(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].passwordHash).toBeUndefined();
    expect(response.body[0].isAgent).toBe(false);
  });

  it('accepts both filter values, rejects malformed filters, and requires authentication', async () => {
    await asAdmin().get('/api/users?active=false').expect(200);
    expect((await asAdmin().get('/api/users?active=yes').expect(400)).body.error.code).toBe(
      'VALIDATION_ERROR',
    );
    expect((await request(app).get('/api/users').expect(401)).body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('POST /api/users', () => {
  const newUser = {
    name: 'Ana Dev',
    email: 'ANA@bugpilot.dev',
    password: 'NewPass123!',
    role: 'DEVELOPER',
  };

  it('creates a normalized active user and stores a bcrypt hash', async () => {
    const response = await asAdmin().post('/api/users').send(newUser).expect(201);
    expect(response.body).toMatchObject({ email: 'ana@bugpilot.dev', role: 'DEVELOPER', active: true });
    expect(response.body.isAgent).toBe(false);
    expect(response.body.passwordHash).toBeUndefined();
    const saved = await prisma.user.findUnique({ where: { email: 'ana@bugpilot.dev' } });
    expect(saved?.passwordHash).not.toBe('NewPass123!');
    expect(await bcrypt.compare('NewPass123!', saved!.passwordHash)).toBe(true);
  });

  it('returns validation, authentication, and role errors before changing data', async () => {
    expect((await asAdmin().post('/api/users').send({ ...newUser, password: 'short' }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await asAdmin().post('/api/users').send({ ...newUser, isAgent: true }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await request(app).post('/api/users').send(newUser).expect(401)).body.error.code).toBe('UNAUTHORIZED');
    expect((await asDeveloper().post('/api/users').send({}).expect(403)).body.error.code).toBe('FORBIDDEN');
    expect(await prisma.user.count()).toBe(2);
  });

  it('rejects duplicate email case insensitively', async () => {
    const response = await asAdmin().post('/api/users').send({ ...newUser, email: 'ADMIN@BUGPILOT.DEV' }).expect(409);
    expect(response.body.error.code).toBe('EMAIL_IN_USE');
  });
});

describe('PATCH /api/users/:id', () => {
  it('updates public data and deactivates without deleting or changing assignments', async () => {
    const assignedBug = await makeBug(adminId, { assigneeId: developerId });
    const response = await asAdmin()
      .patch(`/api/users/${developerId}`)
      .send({ name: 'Developer Updated', active: false })
      .expect(200);
    expect(response.body).toMatchObject({ name: 'Developer Updated', active: false });
    expect(response.body.passwordHash).toBeUndefined();
    await asAdmin().get('/api/users?active=true').expect(200).then((result) => {
      expect(result.body.some((user: { id: number }) => user.id === developerId)).toBe(false);
    });
    expect(await prisma.bug.findUnique({ where: { id: assignedBug.id } })).toMatchObject({
      assigneeId: developerId,
    });
  });

  it('changes roles immediately for tokens, and supports reactivation', async () => {
    await asAdmin().patch(`/api/users/${developerId}`).send({ role: 'ADMIN' }).expect(200);
    expect((await asDeveloper().get('/api/auth/me').expect(200)).body.role).toBe('ADMIN');
    await asAdmin().patch(`/api/users/${developerId}`).send({ active: false }).expect(200);
    expect((await asDeveloper().get('/api/auth/me').expect(401)).body.error.code).toBe('UNAUTHORIZED');
    await asAdmin().patch(`/api/users/${developerId}`).send({ active: true }).expect(200);
  });

  it('rejects invalid input, missing users, forbidden roles, and admin self-modification', async () => {
    expect((await asAdmin().patch(`/api/users/${developerId}`).send({}).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await asAdmin().patch('/api/users/9999').send({ name: 'Missing' }).expect(404)).body.error.code).toBe('NOT_FOUND');
    expect((await asDeveloper().patch(`/api/users/${developerId}`).send({}).expect(403)).body.error.code).toBe('FORBIDDEN');
    for (const body of [{ active: false }, { role: 'DEVELOPER' }]) {
      expect((await asAdmin().patch(`/api/users/${adminId}`).send(body).expect(409)).body.error.code).toBe('SELF_MODIFICATION');
    }
  });

  it('keeps the agent identity system-managed while allowing deactivation', async () => {
    const agent = await makeUser({ name: 'Agente IA', email: 'agent@bugpilot.dev', isAgent: true });
    expect((await asAdmin().patch(`/api/users/${agent.id}`).send({ role: 'ADMIN' }).expect(409)).body.error.code).toBe('AGENT_IMMUTABLE');
    expect((await asAdmin().patch(`/api/users/${agent.id}`).send({ isAgent: false }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    const deactivated = await asAdmin().patch(`/api/users/${agent.id}`).send({ active: false }).expect(200);
    expect(deactivated.body).toMatchObject({ isAgent: true, active: false });
  });

  it('rejects unauthenticated calls and non-numeric ids', async () => {
    expect((await request(app).patch(`/api/users/${developerId}`).send({ name: 'Other' }).expect(401)).body.error.code).toBe('UNAUTHORIZED');
    expect((await asAdmin().patch('/api/users/abc').send({ name: 'Other' }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
  });
});
