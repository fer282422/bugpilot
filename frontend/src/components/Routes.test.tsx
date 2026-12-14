import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

const developer = {
  id: 2,
  name: 'Ana Dev',
  email: 'ana@bugpilot.dev',
  role: 'DEVELOPER' as const,
  active: true,
  createdAt: '2026-12-06T10:00:00.000Z',
};

describe('guarda por rol', () => {
  beforeEach(() => {
    localStorage.setItem('bugpilot.token', 'token-dev');
    window.history.replaceState({}, '', '/admin/users');
  });

  it('redirige a un developer y avisa que la sección es exclusiva', async () => {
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
        return Promise.resolve(
          new Response(JSON.stringify(path === '/api/auth/me' ? developer : dashboard), {
            status: 200,
          }),
        );
      }),
    );
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(await screen.findByText(/No tienes permiso para acceder/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Usuarios' })).not.toBeInTheDocument();
  });
});
