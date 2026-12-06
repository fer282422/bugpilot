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

function bug(status: string, assignee: { id: number; name: string; email: string } | null) {
  return {
    id: 42,
    title: 'Error de perfil',
    description: 'Al guardar el perfil aparece una pantalla en blanco.',
    stepsToReproduce: null,
    status,
    priority: 'ALTA',
    reporter: { id: 3, name: 'Luis Pérez', email: 'luis@bugpilot.dev' },
    assignee,
    createdAt: '2026-12-06T10:00:00.000Z',
    updatedAt: '2026-12-06T11:00:00.000Z',
    closedAt: null,
  };
}

function setup(detail: ReturnType<typeof bug>) {
  localStorage.setItem('bugpilot.token', 'developer-token');
  window.history.replaceState({}, '', '/bugs/42');
  vi.stubGlobal('fetch', vi.fn().mockImplementation((input: RequestInfo | URL) => {
    const path = new URL(String(input), 'http://localhost').pathname;
    if (path === '/api/auth/me') return Promise.resolve(new Response(JSON.stringify(developer), { status: 200 }));
    if (path === '/api/bugs/42') return Promise.resolve(new Response(JSON.stringify(detail), { status: 200 }));
    if (path === '/api/bugs/42/comments') return Promise.resolve(new Response('[]', { status: 200 }));
    return Promise.resolve(new Response('[]', { status: 200 }));
  }));
  render(<App />);
}

describe('acciones del detalle según rol', () => {
  beforeEach(() => { window.history.replaceState({}, '', '/bugs/42'); });

  it('muestra al developer el paso a progreso aun sin responsable', async () => {
    setup(bug('ABIERTO', null));

    expect(await screen.findByRole('heading', { name: '#42 Error de perfil' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pasar a En progreso' })).toBeInTheDocument();
    expect(screen.getByText('Requiere un responsable asignado.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar bug' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Responsable')).not.toBeInTheDocument();
  });

  it('solo permite al developer asignado mover un bug en progreso a resuelto', async () => {
    setup(bug('EN_PROGRESO', developer));

    expect(await screen.findByRole('button', { name: 'Marcar como resuelto' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar bug' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
  });
});
