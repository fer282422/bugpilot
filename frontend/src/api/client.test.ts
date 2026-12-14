import { describe, expect, it, vi } from 'vitest';
import { api, TOKEN_KEY } from './client';

describe('cliente API', () => {
  it('adjunta el JWT guardado en localStorage', async () => {
    localStorage.setItem('bugpilot.token', 'jwt-token');
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await api.request<{ ok: boolean }>('/bugs');

    expect(fetchMock).toHaveBeenCalledWith('/api/bugs', expect.any(Object));
    const options = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(options.headers).get('Authorization')).toBe('Bearer jwt-token');
  });

  it('parsea el formato uniforme de error y conserva el mensaje', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: { code: 'ASSIGNEE_REQUIRED', message: 'El bug debe estar asignado' },
          }),
          { status: 409 },
        ),
      ),
    );

    await expect(api.request('/bugs')).rejects.toMatchObject({
      status: 409,
      code: 'ASSIGNEE_REQUIRED',
      message: 'El bug debe estar asignado',
    });
  });

  it('usa metodos, rutas y cuerpos correctos para las mutaciones de bugs', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await api.assignBug(42, 7);
    await api.changeBugStatus(42, 'CERRADO', 'Motivo del cierre');
    await api.createComment(42, 'Lo reproduje.');
    await api.createBug({
      title: 'Error al guardar perfil',
      description: 'El perfil no se guarda al pulsar el boton.',
      stepsToReproduce: 'Abrir perfil y guardar',
      priority: 'CRITICA',
    });

    const calls = fetchMock.mock.calls.map(([input, options]) => {
      const requestOptions = options as RequestInit;
      return {
        path: String(input),
        method: requestOptions.method,
        body: requestOptions.body,
      };
    });
    expect(calls).toEqual([
      {
        path: '/api/bugs/42/assign',
        method: 'PATCH',
        body: JSON.stringify({ assigneeId: 7 }),
      },
      {
        path: '/api/bugs/42/status',
        method: 'PATCH',
        body: JSON.stringify({ status: 'CERRADO', comment: 'Motivo del cierre' }),
      },
      {
        path: '/api/bugs/42/comments',
        method: 'POST',
        body: JSON.stringify({ body: 'Lo reproduje.' }),
      },
      {
        path: '/api/bugs',
        method: 'POST',
        body: JSON.stringify({
          title: 'Error al guardar perfil',
          description: 'El perfil no se guarda al pulsar el boton.',
          stepsToReproduce: 'Abrir perfil y guardar',
          priority: 'CRITICA',
        }),
      },
    ]);
  });

  it('borra la sesion y emite bugpilot:unauthorized ante un 401', async () => {
    localStorage.setItem(TOKEN_KEY, 'expired-token');
    localStorage.setItem('bugpilot.user', '{"id":1}');
    const unauthorized = vi.fn();
    window.addEventListener('bugpilot:unauthorized', unauthorized);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Sesion expirada' } }), {
          status: 401,
        }),
      ),
    );

    await expect(api.me()).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem('bugpilot.user')).toBeNull();
    expect(unauthorized).toHaveBeenCalledTimes(1);
    window.removeEventListener('bugpilot:unauthorized', unauthorized);
  });
});
