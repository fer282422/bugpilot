import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { config } from '../../config/env';
import { prisma } from '../../config/prisma';

let adminId: number;
let developerId: number;
let inactiveId: number;
let agentId: number;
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
  const inactive = await prisma.user.create({
    data: { name: 'Inactive', email: 'inactive@bugpilot.dev', passwordHash, active: false },
  });
  const agent = await prisma.user.create({
    data: { name: 'Agente IA', email: 'agent@bugpilot.dev', passwordHash, role: 'DEVELOPER', isAgent: true },
  });
  adminId = admin.id;
  developerId = developer.id;
  inactiveId = inactive.id;
  agentId = agent.id;
  developerToken = jwt.sign({ sub: String(developer.id), role: 'DEVELOPER' }, config.jwtSecret, {
    expiresIn: '8h',
  });
});
afterAll(async () => prisma.$disconnect());

describe('GET /api/health', () => {
  it('returns status and timestamp without authentication', async () => {
    const response = await request(app).get('/api/health').expect(200);
    expect(response.body.status).toBe('ok');
    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in an active user with normalized email and never returns the hash', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ADMIN@bugpilot.dev', password: 'TestPass123!' })
      .expect(200);
    expect(response.body.user).toMatchObject({ id: adminId, role: 'ADMIN' });
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.body.user.isAgent).toBe(false);
    const payload = jwt.decode(response.body.token) as jwt.JwtPayload;
    expect(payload.exp! - payload.iat!).toBe(8 * 60 * 60);
  });

  it('returns the same credentials error for an unknown email and wrong password', async () => {
    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@bugpilot.dev', password: 'wrong' })
      .expect(401);
    const missing = await request(app)
      .post('/api/auth/login')
      .send({ email: 'missing@bugpilot.dev', password: 'wrong' })
      .expect(401);
    expect(wrong.body.error).toEqual(missing.body.error);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('distinguishes correct credentials for inactive users from bad credentials', async () => {
    const inactive = await request(app)
      .post('/api/auth/login')
      .send({ email: 'inactive@bugpilot.dev', password: 'TestPass123!' })
      .expect(403);
    expect(inactive.body.error.code).toBe('USER_INACTIVE');
    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: 'inactive@bugpilot.dev', password: 'wrong' })
      .expect(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('restricts agent login to the worker client header without replacing the password', async () => {
    const webLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'agent@bugpilot.dev', password: 'TestPass123!' })
      .expect(403);
    expect(webLogin.body.error.code).toBe('AGENT_LOGIN_RESTRICTED');

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .set('X-BugPilot-Client', 'agent-worker')
      .send({ email: 'agent@bugpilot.dev', password: 'wrong' })
      .expect(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');

    const login = await request(app)
      .post('/api/auth/login')
      .set('X-BugPilot-Client', 'agent-worker')
      .send({ email: 'agent@bugpilot.dev', password: 'TestPass123!' })
      .expect(200);
    expect(login.body.user).toMatchObject({ id: agentId, role: 'DEVELOPER', isAgent: true });
  });

  it('rejects invalid and unknown body fields', async () => {
    const invalid = await request(app).post('/api/auth/login').send({ email: 'bad' }).expect(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    const extra = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@bugpilot.dev', password: 'test', extra: true })
      .expect(400);
    expect(extra.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/auth/me', () => {
  it('returns current public user details', async () => {
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${developerToken}`)
      .expect(200);
    expect(response.body).toMatchObject({ id: developerId, role: 'DEVELOPER' });
    expect(response.body.passwordHash).toBeUndefined();
    expect(response.body.isAgent).toBe(false);
  });

  it.each(['', 'Bearer invalid'])('rejects missing or invalid token %s', async (authorization) => {
    const req = request(app).get('/api/auth/me');
    if (authorization) req.set('Authorization', authorization);
    expect((await req.expect(401)).body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects tokens whose user is inactive or missing and reloads the current role', async () => {
    const inactiveToken = jwt.sign({ sub: String(inactiveId) }, config.jwtSecret);
    expect(
      (await request(app).get('/api/auth/me').set('Authorization', `Bearer ${inactiveToken}`).expect(401))
        .body.error.code,
    ).toBe('UNAUTHORIZED');
    await prisma.user.update({ where: { id: developerId }, data: { role: 'ADMIN' } });
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${developerToken}`)
      .expect(200);
    expect(me.body.role).toBe('ADMIN');
  });
});
