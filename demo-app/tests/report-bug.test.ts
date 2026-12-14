import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app, resetDemoState } from '../src/app';

const serviceEnv = {
  BUGPILOT_API_URL: 'http://bugpilot.test/api',
  REPORTER_EMAIL: 'tienda@bugpilot.dev',
  REPORTER_PASSWORD: 'Tienda123!',
};

function saveEnv() {
  return {
    BUGPILOT_API_URL: process.env.BUGPILOT_API_URL,
    REPORTER_EMAIL: process.env.REPORTER_EMAIL,
    REPORTER_PASSWORD: process.env.REPORTER_PASSWORD,
  };
}

function restoreEnv(saved: ReturnType<typeof saveEnv>) {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

const payload = {
  title: 'El total del carrito no coincide con el cupón',
  description: 'Con el cupón BIENVENIDA10 el total mostrado es menor que el esperado.',
  stepsToReproduce: '1. Agrega Café molido.\n2. Aplica BIENVENIDA10.',
  priority: 'ALTA',
  pageUrl: 'http://localhost:4000/',
  browser: 'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0',
};

describe('POST /api/report-bug', () => {
  let saved: ReturnType<typeof saveEnv>;

  beforeEach(() => {
    resetDemoState();
    saved = saveEnv();
    Object.assign(process.env, serviceEnv);
  });

  afterEach(() => {
    restoreEnv(saved);
    vi.unstubAllGlobals();
  });

  it('crea el bug en BugPilot con la cuenta de servicio y agrega URL y navegador', async () => {
    const fetchMock = vi.fn(async (input: URL | RequestInfo, _init: RequestInit) => {
      const url = String(input);
      if (url === 'http://bugpilot.test/api/auth/login') {
        return Response.json({ token: 'service-token' });
      }
      if (url === 'http://bugpilot.test/api/bugs') {
        return Response.json({ id: 42, title: payload.title }, { status: 201 });
      }
      return new Response('not found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const response = await request(app).post('/api/report-bug').send(payload).expect(201);
    expect(response.body).toEqual({ bug: { id: 42, title: payload.title } });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const loginOptions = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(loginOptions.body))).toEqual({
      email: 'tienda@bugpilot.dev',
      password: 'Tienda123!',
    });

    const bugOptions = fetchMock.mock.calls[1][1] as RequestInit;
    expect((bugOptions.headers as Record<string, string>).Authorization).toBe('Bearer service-token');
    const bugPayload = JSON.parse(String(bugOptions.body));
    expect(bugPayload).toMatchObject({
      title: payload.title,
      stepsToReproduce: payload.stepsToReproduce,
      priority: 'ALTA',
    });
    expect(bugPayload.description).toContain(payload.description);
    expect(bugPayload.description).toContain(`Página: ${payload.pageUrl}`);
    expect(bugPayload.description).toContain(`Navegador: ${payload.browser}`);
  });

  it('limita a cinco reportes por minuto por IP y responde con el formato RN-14', async () => {
    const fetchMock = vi.fn(async (input: URL | RequestInfo) => {
      if (String(input).endsWith('/auth/login')) return Response.json({ token: 'service-token' });
      return Response.json({ id: 42, title: payload.title }, { status: 201 });
    });
    vi.stubGlobal('fetch', fetchMock);

    for (let index = 0; index < 5; index += 1) {
      await request(app).post('/api/report-bug').send(payload).expect(201);
    }
    const response = await request(app).post('/api/report-bug').send(payload).expect(429);

    expect(response.body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: 'Se permiten hasta 5 reportes por minuto desde esta IP.',
      },
    });
    expect(fetchMock).toHaveBeenCalledTimes(10);
  });

  it('usa el referer y el user-agent cuando el formulario no los envía', async () => {
    const fetchMock = vi.fn(async (input: URL | RequestInfo, _init: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) return Response.json({ token: 'service-token' });
      return Response.json({ id: 7, title: payload.title }, { status: 201 });
    });
    vi.stubGlobal('fetch', fetchMock);

    await request(app)
      .post('/api/report-bug')
      .set('Referer', 'http://localhost:4000/#buscar')
      .set('User-Agent', 'RapiTest/1.0')
      .send({
        title: payload.title,
        description: payload.description,
        stepsToReproduce: payload.stepsToReproduce,
        priority: payload.priority,
      })
      .expect(201);

    const bugPayload = JSON.parse(String((fetchMock.mock.calls[1][1] as RequestInit).body));
    expect(bugPayload.description).toContain('Página: http://localhost:4000/#buscar');
    expect(bugPayload.description).toContain('Navegador: RapiTest/1.0');
  });

  it('responde con un mensaje claro cuando BugPilot no está disponible', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED')));

    const response = await request(app).post('/api/report-bug').send(payload).expect(502);
    expect(response.body.error).toContain('No pudimos crear el bug en BugPilot');
    expect(response.body.error).toContain('connect ECONNREFUSED');
  });

  it('informa cuando la cuenta de servicio es rechazada o la creación falla', async () => {
    const rejected = vi.fn(async () =>
      Response.json({ error: { code: 'INVALID_CREDENTIALS', message: 'Credenciales inválidas' } }, { status: 401 }),
    );
    vi.stubGlobal('fetch', rejected);
    const loginError = await request(app).post('/api/report-bug').send(payload).expect(502);
    expect(loginError.body.error).toContain('rechazó la cuenta de servicio');
    expect(loginError.body.error).toContain('Credenciales inválidas');

    const failingCreate = vi.fn(async (input: URL | RequestInfo, _init: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) return Response.json({ token: 'service-token' });
      return Response.json({ error: { message: 'Base de datos no disponible' } }, { status: 500 });
    });
    vi.stubGlobal('fetch', failingCreate);
    const createError = await request(app).post('/api/report-bug').send(payload).expect(502);
    expect(createError.body.error).toContain('no pudo crear el bug');
    expect(createError.body.error).toContain('Base de datos no disponible');
  });

  it('valida los campos antes de llamar a BugPilot', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const shortTitle = await request(app)
      .post('/api/report-bug')
      .send({ ...payload, title: 'Mal' })
      .expect(400);
    expect(shortTitle.body.error).toContain('título');

    const badPriority = await request(app)
      .post('/api/report-bug')
      .send({ ...payload, priority: 'URGENTE' })
      .expect(400);
    expect(badPriority.body.error).toContain('prioridad');

    const emptyDescription = await request(app)
      .post('/api/report-bug')
      .send({ ...payload, description: 'corto' })
      .expect(400);
    expect(emptyDescription.body.error).toContain('descripción');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('explica qué variables faltan cuando el reporte no está configurado', async () => {
    delete process.env.BUGPILOT_API_URL;
    delete process.env.REPORTER_EMAIL;
    delete process.env.REPORTER_PASSWORD;
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const response = await request(app).post('/api/report-bug').send(payload).expect(503);
    expect(response.body.error).toContain('BUGPILOT_API_URL');
    expect(response.body.error).toContain('REPORTER_EMAIL');
    expect(response.body.error).toContain('REPORTER_PASSWORD');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
