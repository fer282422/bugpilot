import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

const admin = {
  id: 1,
  name: 'Admin',
  email: 'admin@bugpilot.dev',
  role: 'ADMIN' as const,
  active: true,
  createdAt: '2026-12-06T10:00:00.000Z',
};

function response(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  );
}

describe('login', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/login');
  });

  it('inicia sesión y guarda el JWT', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const path = new URL(String(input), 'http://localhost').pathname;
        const dashboard = {
          total: 0,
          byStatus: { ABIERTO: 0, EN_PROGRESO: 0, RESUELTO: 0, CERRADO: 0 },
          byPriority: { BAJA: 0, MEDIA: 0, ALTA: 0, CRITICA: 0 },
          openCritical: 0,
          assignedToMe: 0,
          recent: [],
        };
        return path === '/api/auth/login'
          ? response({ token: 'jwt-demo', user: admin })
          : response(dashboard);
      }),
    );
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('Correo electrónico *'), 'admin@bugpilot.dev');
    await user.type(screen.getByLabelText('Contraseña *'), 'Admin123!');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(localStorage.getItem('bugpilot.token')).toBe('jwt-demo');
  });

  it('muestra el mensaje del backend si las credenciales son inválidas', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementation(() =>
          response(
            { error: { code: 'INVALID_CREDENTIALS', message: 'Credenciales inválidas' } },
            401,
          ),
        ),
    );
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('Correo electrónico *'), 'admin@bugpilot.dev');
    await user.type(screen.getByLabelText('Contraseña *'), 'incorrecta');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Credenciales inválidas');
    expect(localStorage.getItem('bugpilot.token')).toBeNull();
  });

  it('valida los campos requeridos antes de enviar', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(await screen.findByText('El correo es obligatorio.')).toBeInTheDocument();
    expect(screen.getByText('La contraseña es obligatoria.')).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
  });

  it('conserva el token y muestra un aviso cuando falla la validacion por red', async () => {
    localStorage.setItem('bugpilot.token', 'token-temporal');
    window.history.replaceState({}, '', '/');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Conservamos el token');
    expect(localStorage.getItem('bugpilot.token')).toBe('token-temporal');
  });

  it('conserva el token y muestra un aviso cuando el servidor falla al validar', async () => {
    localStorage.setItem('bugpilot.token', 'token-temporal');
    window.history.replaceState({}, '', '/');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'Fallo' } }), {
          status: 503,
        }),
      ),
    );
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Conservamos el token');
    expect(localStorage.getItem('bugpilot.token')).toBe('token-temporal');
  });
});
