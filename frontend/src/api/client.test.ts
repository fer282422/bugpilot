import { describe, expect, it, vi } from 'vitest';
import { api } from './client';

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
});
