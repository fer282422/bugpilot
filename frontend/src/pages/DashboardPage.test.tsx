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

const summary = {
  total: 11,
  byStatus: { ABIERTO: 2, EN_PROGRESO: 3, RESUELTO: 4, CERRADO: 2 },
  byPriority: { BAJA: 1, MEDIA: 4, ALTA: 3, CRITICA: 3 },
  openCritical: 5,
  assignedToMe: 3,
  recent: [
    {
      id: 42,
      title: 'Error al guardar el perfil',
      status: 'ABIERTO',
      priority: 'CRITICA',
      reporter: { id: 1, name: 'Admin', email: 'admin@bugpilot.dev' },
      assignee: null,
      createdAt: '2026-12-06T12:00:00.000Z',
      updatedAt: '2026-12-06T12:00:00.000Z',
      closedAt: null,
    },
  ],
};

describe('dashboard', () => {
  beforeEach(() => {
    localStorage.setItem('bugpilot.token', 'token-dev');
    window.history.replaceState({}, '', '/');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const path = new URL(String(input), 'http://localhost').pathname;
        const result = path === '/api/auth/me' ? developer : summary;
        return Promise.resolve(new Response(JSON.stringify(result), { status: 200 }));
      }),
    );
  });

  it('usa byStatus.ABIERTO y openCritical en sus tarjetas y muestra gráficos accesibles', async () => {
    render(<App />);

    const openCard = await screen.findByRole('link', { name: /Abiertos/ });
    const criticalCard = screen.getByRole('link', { name: /Críticos abiertos/ });
    expect(openCard).toHaveTextContent('2');
    expect(criticalCard).toHaveTextContent('5');
    expect(criticalCard).toHaveAttribute('href', '/bugs?priority=CRITICA');
    expect(
      screen.getByRole('img', {
        name: 'Bugs por estado: Abierto 2, En progreso 3, Resuelto 4, Cerrado 2',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Bugs por prioridad: Baja 1, Media 4, Alta 3, Crítica 3' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /#42 Error al guardar el perfil/ }),
    ).toBeInTheDocument();
  });
});
