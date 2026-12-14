import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BugPilotApi, readApiConfig } from '../src/api.js';
import { createServer, readAllowedTools } from '../src/server.js';

const baseUrl = 'https://bugpilot.test/api';
const email = 'demo@example.test';
const password = 'demo-password';
const mockFetch = vi.fn<typeof fetch>();

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

function errorResponse(code: string, message: string, status: number): Response {
  return json({ error: { code, message } }, status);
}

function toolData(result: CallToolResult): unknown {
  const content = result.content[0];
  if (content?.type !== 'text') throw new Error('Se esperaba contenido de texto.');
  return JSON.parse(content.text) as unknown;
}

describe('servidor MCP de BugPilot', () => {
  let client: Client;
  let server: ReturnType<typeof createServer>;

  beforeEach(async () => {
    mockFetch.mockReset();
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    server = createServer(new BugPilotApi({ baseUrl: baseUrl + '/', email, password }, mockFetch));
    client = new Client({ name: 'pruebas', version: '0.1.0' });
    await server.connect(serverTransport);
    await client.connect(clientTransport);
  });

  afterEach(async () => {
    await client.close();
    await server.close();
  });

  async function call(name: string, args: Record<string, unknown> = {}): Promise<CallToolResult> {
    const result = await client.callTool({ name, arguments: args });
    if (!Array.isArray(result.content)) throw new Error('Falta el resultado de la herramienta.');
    return result as CallToolResult;
  }

  function requestAt(index: number): Request {
    const [url, init] = mockFetch.mock.calls[index];
    return new Request(url, init);
  }

  it('anuncia las seis herramientas y valida con Zod antes de llamar a la API', async () => {
    const { tools } = await client.listTools();
    expect(tools.map(({ name }) => name)).toEqual([
      'list_bugs', 'get_bug', 'create_bug', 'add_comment', 'get_stats', 'list_users',
    ]);
    expect((await call('list_bugs', { assigneeId: 0, status: 'abierto' })).isError).toBe(true);
    expect((await call('create_bug', { title: '  ', priority: 'MEDIA' })).isError).toBe(true);
    expect((await call('add_comment', { bugId: 1, body: '   ' })).isError).toBe(true);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('inicia sesión y transmite todos los filtros con la paginación de la API', async () => {
    const page = { data: [{ id: 21 }], page: 2, pageSize: 10, total: 12 };
    mockFetch.mockResolvedValueOnce(json({ token: 'jwt' })).mockResolvedValueOnce(json(page));
    const result = await call('list_bugs', {
      status: 'ABIERTO', priority: 'ALTA', assigneeId: 2, q: ' cupón + envío ', page: 2,
    });

    expect(result.isError).toBeFalsy();
    expect(toolData(result)).toEqual(page);
    const login = requestAt(0);
    expect(login.url).toBe(baseUrl + '/auth/login');
    expect(login.method).toBe('POST');
    expect(login.headers.get('content-type')).toBe('application/json');
    expect(login.headers.has('authorization')).toBe(false);
    expect(login.headers.get('X-BugPilot-Client')).toBe('agent-worker');
    expect(await login.json()).toEqual({ email, password });

    const list = requestAt(1);
    expect(list.headers.get('authorization')).toBe('Bearer jwt');
    const url = new URL(list.url);
    expect(url.origin + url.pathname).toBe(baseUrl + '/bugs');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      status: 'ABIERTO', priority: 'ALTA', assigneeId: '2', q: 'cupón + envío', page: '2',
    });
  });

  it('combina detalle, comentarios e historial sin repetir el login', async () => {
    const bug = { id: 12, title: 'Cupón no se aplica', description: 'El envío conserva el costo original.' };
    const comments = [{ id: 3, body: 'Confirmado en Android.' }];
    const history = [{ id: 7, field: 'status' }];
    mockFetch.mockResolvedValueOnce(json({ token: 'jwt' }))
      .mockResolvedValueOnce(json(bug))
      .mockResolvedValueOnce(json(comments))
      .mockResolvedValueOnce(json(history));

    expect(toolData(await call('get_bug', { id: 12 }))).toEqual({ ...bug, comments, history });
    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([
      '/auth/login', '/bugs/12', '/bugs/12/comments', '/bugs/12/history',
    ].map((path) => baseUrl + path));
    for (const index of [1, 2, 3]) {
      expect(requestAt(index).headers.get('authorization')).toBe('Bearer jwt');
    }
  });

  it('crea un bug y comenta usando el mismo JWT', async () => {
    const bug = { id: 8, status: 'ABIERTO' };
    const body = { title: 'Pago rechazado', description: 'La tarjeta de pruebas se rechaza.', priority: 'ALTA' };
    const comment = { id: 9, bugId: bug.id, body: 'Validado en la compilación de QA.' };
    mockFetch.mockResolvedValueOnce(json({ token: 'jwt' }))
      .mockResolvedValueOnce(json(bug, 201))
      .mockResolvedValueOnce(json(comment, 201))
      .mockResolvedValueOnce(json(bug, 201));

    expect(toolData(await call('create_bug', body))).toEqual(bug);
    expect(toolData(await call('add_comment', { bugId: bug.id, body: ' ' + comment.body }))).toEqual(comment);
    await call('create_bug', { ...body, stepsToReproduce: ' Seleccionar una tarjeta de pruebas. ' });

    const create = requestAt(1);
    expect(create.url).toBe(baseUrl + '/bugs');
    expect(create.method).toBe('POST');
    expect(await create.json()).toEqual(body);
    const addComment = requestAt(2);
    expect(addComment.url).toBe(baseUrl + '/bugs/8/comments');
    expect(addComment.method).toBe('POST');
    expect(addComment.headers.get('authorization')).toBe('Bearer jwt');
    expect(await addComment.json()).toEqual({ body: comment.body });
    expect(await requestAt(3).json()).toEqual({ ...body, stepsToReproduce: 'Seleccionar una tarjeta de pruebas.' });
  });

  it('consulta dashboard y usuarios', async () => {
    const stats = { total: 10, openCritical: 3 };
    const users = [{ id: 2, name: 'Ana García', role: 'DEVELOPER', active: true }];
    mockFetch.mockResolvedValueOnce(json({ token: 'jwt' }))
      .mockResolvedValueOnce(json(stats))
      .mockResolvedValueOnce(json(users));

    expect(toolData(await call('get_stats'))).toEqual(stats);
    expect(toolData(await call('list_users'))).toEqual(users);
    expect(requestAt(1).url).toBe(baseUrl + '/dashboard/summary');
    expect(requestAt(2).url).toBe(baseUrl + '/users');
  });

  it('renueva el JWT ante 401 y reenvía la petición con su cuerpo original', async () => {
    const comment = { id: 9, bugId: 8, body: 'Confirmado en Android.' };
    mockFetch.mockResolvedValueOnce(json({ token: 'vencido' }))
      .mockResolvedValueOnce(errorResponse('UNAUTHORIZED', 'No autenticado', 401))
      .mockResolvedValueOnce(json({ token: 'vigente' }))
      .mockResolvedValueOnce(json(comment, 201));

    expect(toolData(await call('add_comment', { bugId: 8, body: comment.body }))).toEqual(comment);
    expect(mockFetch).toHaveBeenCalledTimes(4);
    expect(requestAt(2).url).toBe(baseUrl + '/auth/login');
    const first = requestAt(1);
    const retried = requestAt(3);
    expect(first.headers.get('authorization')).toBe('Bearer vencido');
    expect(retried.headers.get('authorization')).toBe('Bearer vigente');
    expect(retried.url).toBe(first.url);
    expect(retried.method).toBe(first.method);
    expect(await retried.json()).toEqual(await first.json());
  });

  it('comparte el login inicial y la renovación entre peticiones concurrentes', async () => {
    let logins = 0;
    mockFetch.mockImplementation(async (url, options) => {
      if (url === baseUrl + '/auth/login') {
        logins += 1;
        return json({ token: logins === 1 ? 'vencido' : 'vigente' });
      }
      if (new Headers(options?.headers).get('authorization') === 'Bearer vencido') {
        return errorResponse('UNAUTHORIZED', 'No autenticado', 401);
      }
      return json({ ok: true });
    });

    const results = await Promise.all([call('get_stats'), call('list_users')]);
    expect(results.map(toolData)).toEqual([{ ok: true }, { ok: true }]);
    expect(logins).toBe(2);
  });

  it('conserva RN-14 cuando el reintento también recibe 401', async () => {
    mockFetch.mockResolvedValueOnce(json({ token: 'vencido' }))
      .mockResolvedValueOnce(errorResponse('UNAUTHORIZED', 'No autenticado', 401))
      .mockResolvedValueOnce(json({ token: 'otro' }))
      .mockResolvedValueOnce(errorResponse('UNAUTHORIZED', 'Sesión rechazada', 401));

    const result = await call('list_users');
    expect(result.isError).toBe(true);
    expect(toolData(result)).toEqual({ error: { code: 'UNAUTHORIZED', message: 'Sesión rechazada' } });
    expect(mockFetch).toHaveBeenCalledTimes(4);
  });

  it('devuelve el error de login sin reintentar credenciales inválidas', async () => {
    mockFetch.mockResolvedValueOnce(errorResponse('INVALID_CREDENTIALS', 'Credenciales inválidas', 401));

    const result = await call('get_stats');
    expect(result.isError).toBe(true);
    expect(toolData(result)).toEqual({ error: { code: 'INVALID_CREDENTIALS', message: 'Credenciales inválidas' } });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('devuelve los detalles de la API y evita consultar comentarios e historial si no hay bug', async () => {
    const error = { code: 'NOT_FOUND', message: 'Bug no encontrado', details: { id: 9 } };
    mockFetch.mockResolvedValueOnce(json({ token: 'jwt' })).mockResolvedValueOnce(json({ error }, 404));

    const result = await call('get_bug', { id: 9 });
    expect(result.isError).toBe(true);
    expect(toolData(result)).toEqual({ error });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('devuelve un error de herramienta si falla la lectura del historial', async () => {
    mockFetch.mockResolvedValueOnce(json({ token: 'jwt' }))
      .mockResolvedValueOnce(json({ id: 9 }))
      .mockResolvedValueOnce(json([]))
      .mockResolvedValueOnce(errorResponse('INTERNAL_ERROR', 'Error interno del servidor', 500));

    const result = await call('get_bug', { id: 9 });
    expect(result.isError).toBe(true);
    expect(toolData(result)).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' } });
  });

  it('convierte una falla de red y una respuesta no JSON en resultados de error', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Falla simulada'))
      .mockResolvedValueOnce(json({ token: 'jwt' }))
      .mockResolvedValueOnce(new Response('Servicio no disponible', { status: 503 }));

    const networkError = await call('list_users');
    const responseError = await call('list_users');
    expect(networkError.isError).toBe(true);
    expect(responseError.isError).toBe(true);
    expect(toolData(networkError)).toMatchObject({ error: { code: 'API_UNAVAILABLE' } });
    expect(toolData(responseError)).toMatchObject({ error: { code: 'API_ERROR', message: expect.stringContaining('503') } });
  });
});

it('lee la configuración del entorno y aplica la URL predeterminada', () => {
  expect(readApiConfig({ BUGPILOT_API_URL: '' }).baseUrl).toBe('http://localhost:3100/api');
  expect(readApiConfig({
    BUGPILOT_API_URL: baseUrl, BUGPILOT_EMAIL: email, BUGPILOT_PASSWORD: password,
  })).toEqual({ baseUrl, email, password });
});

it('permite HTTP solo para loopback y exige HTTPS para otros hosts', () => {
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    expect(readApiConfig({ BUGPILOT_API_URL: `http://${host}:3100/api` }).baseUrl)
      .toBe(`http://${host}:3100/api`);
  }
  expect(() => readApiConfig({ BUGPILOT_API_URL: 'http://bugpilot.example/api' }))
    .toThrow('BUGPILOT_API_URL debe usar HTTPS');
  expect(() => readApiConfig({ BUGPILOT_API_URL: 'not a URL' }))
    .toThrow('BUGPILOT_API_URL debe ser una URL HTTPS válida');
});

it('limita el registro de herramientas a BUGPILOT_TOOLS cuando se define', async () => {
  const allowedTools = readAllowedTools('list_bugs, get_bug, add_comment, get_stats, list_users');
  const restrictedServer = createServer(new BugPilotApi({ baseUrl, email, password }, mockFetch), allowedTools);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const restrictedClient = new Client({ name: 'triage', version: '0.1.0' });
  try {
    await restrictedServer.connect(serverTransport);
    await restrictedClient.connect(clientTransport);
    const { tools } = await restrictedClient.listTools();
    expect(tools.map(({ name }) => name)).toEqual([
      'list_bugs', 'get_bug', 'add_comment', 'get_stats', 'list_users',
    ]);
    expect(tools.some(({ name }) => name === 'create_bug')).toBe(false);
  } finally {
    await restrictedClient.close();
    await restrictedServer.close();
  }
  expect(readAllowedTools(undefined)).toBeUndefined();
  expect(readAllowedTools(' , ')).toEqual(new Set());
});
