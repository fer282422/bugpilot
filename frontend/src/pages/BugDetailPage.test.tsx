import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

const developer = {
  id: 2,
  name: 'Ana Dev',
  email: 'ana@bugpilot.dev',
  role: 'DEVELOPER' as const,
  active: true,
  isAgent: false,
  createdAt: '2026-12-06T10:00:00.000Z',
};
const admin = {
  id: 1,
  name: 'Admin',
  email: 'admin@bugpilot.dev',
  role: 'ADMIN' as const,
  active: true,
  isAgent: false,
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

function setup(
  detail: ReturnType<typeof bug>,
  actor: typeof developer | typeof admin = developer,
  users: unknown[] = [],
  comments: unknown[] = [],
  history: unknown[] = [],
) {
  localStorage.setItem('bugpilot.token', `${actor.role.toLowerCase()}-token`);
  window.history.replaceState({}, '', '/bugs/42');
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const path = new URL(String(input), 'http://localhost').pathname;
      if (path === '/api/auth/me')
        return Promise.resolve(new Response(JSON.stringify(actor), { status: 200 }));
      if (path === '/api/bugs/42')
        return Promise.resolve(new Response(JSON.stringify(detail), { status: 200 }));
      if (path === '/api/bugs/42/comments')
        return Promise.resolve(new Response(JSON.stringify(comments), { status: 200 }));
      if (path === '/api/bugs/42/history')
        return Promise.resolve(new Response(JSON.stringify(history), { status: 200 }));
      if (path === '/api/users')
        return Promise.resolve(new Response(JSON.stringify(users), { status: 200 }));
      return Promise.resolve(new Response('[]', { status: 200 }));
    }),
  );
  render(<App />);
}

describe('acciones del detalle según rol', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/bugs/42');
  });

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

  it('muestra asignación, edición y cierre al administrador', async () => {
    setup(bug('RESUELTO', null), admin);

    expect(await screen.findByRole('button', { name: 'Editar' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Responsable' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar bug' })).toBeInTheDocument();
  });

  it('carga usuarios para el developer y muestra nombres en el historial de asignacion', async () => {
    const inactiveUser = {
      ...developer,
      id: 3,
      name: 'Carlos Inactivo',
      active: false,
    };
    const history = [
      {
        id: 15,
        bugId: 42,
        field: 'assigneeId',
        oldValue: '2',
        newValue: '3',
        user: { id: 1, name: 'Admin', email: 'admin@bugpilot.dev' },
        createdAt: '2026-12-06T11:00:00.000Z',
      },
    ];
    localStorage.setItem('bugpilot.token', 'developer-token');
    window.history.replaceState({}, '', '/bugs/42');
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const path = new URL(String(input), 'http://localhost').pathname;
      const response =
        path === '/api/auth/me'
          ? developer
          : path === '/api/bugs/42'
            ? bug('ABIERTO', null)
            : path === '/api/bugs/42/history'
              ? history
              : path === '/api/users'
                ? [developer, inactiveUser]
                : [];
      return Promise.resolve(new Response(JSON.stringify(response), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole('heading', { name: '#42 Error de perfil' })).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([input]) => String(input) === '/api/users')).toBe(true);
    });
    await user.click(screen.getByRole('tab', { name: 'Historial' }));

    expect(await screen.findByText('Carlos Inactivo')).toBeInTheDocument();
    expect(screen.getAllByText('Ana Dev').length).toBeGreaterThan(1);
  });

  it('agrupa personas y agentes, y explica la revisión humana al elegir el agente', async () => {
    const agent = {
      id: 9,
      name: 'Agente IA',
      email: 'agente-ia@bugpilot.dev',
      role: 'DEVELOPER' as const,
      active: true,
      isAgent: true,
      createdAt: '2026-12-06T10:00:00.000Z',
    };
    const user = userEvent.setup();
    setup(bug('ABIERTO', null), admin, [developer, agent]);

    const selector = await screen.findByRole('combobox', { name: 'Responsable' });
    expect(selector.querySelector('optgroup[label="Personas"]')).toBeInTheDocument();
    expect(selector.querySelector('optgroup[label="Agentes IA"]')).toBeInTheDocument();
    await user.selectOptions(selector, '9');

    expect(screen.getByText('El Agente IA analizará y corregirá este bug automáticamente. Un administrador debe revisar y cerrar.')).toBeInTheDocument();
    expect(screen.getAllByText('IA').length).toBeGreaterThan(0);
    expect(document.querySelector('.lucide-bot')).toBeInTheDocument();
  });

  it('destaca comentarios e historial escritos por el agente', async () => {
    const agent = {
      id: 9,
      name: 'Agente IA',
      email: 'agente-ia@bugpilot.dev',
      role: 'DEVELOPER' as const,
      active: true,
      isAgent: true,
      createdAt: '2026-12-06T10:00:00.000Z',
    };
    const comment = {
      id: 31,
      bugId: 42,
      body: 'Diagnóstico y pruebas completadas.',
      author: agent,
      createdAt: '2026-12-06T12:00:00.000Z',
    };
    const history = [
      {
        id: 32,
        bugId: 42,
        field: 'status',
        oldValue: 'ABIERTO',
        newValue: 'EN_PROGRESO',
        user: agent,
        createdAt: '2026-12-06T12:00:00.000Z',
      },
    ];
    const user = userEvent.setup();
    setup(bug('EN_PROGRESO', agent), admin, [agent], [comment], history);

    const commentBody = await screen.findByText('Diagnóstico y pruebas completadas.');
    expect(commentBody.closest('li')).toHaveClass(
      'bg-violet-50',
      'dark:bg-violet-950/40',
      'dark:border-violet-500',
    );
    expect(screen.getByText('El Agente IA analizará y corregirá este bug automáticamente. Un administrador debe revisar y cerrar.').parentElement).toHaveClass(
      'text-violet-900',
      'dark:text-violet-100',
    );
    expect(screen.getAllByText('IA')[0]).toHaveClass(
      'bg-violet-50',
      'text-violet-800',
      'dark:bg-violet-900',
      'dark:text-violet-100',
    );
    await user.click(screen.getByRole('tab', { name: 'Historial' }));

    expect(
      await screen.findByText(
        (_, element) =>
          element?.tagName === 'P' &&
          element.textContent?.includes('Estado: Abierto → En progreso') === true,
      ),
    ).toBeInTheDocument();
    expect(document.querySelectorAll('.lucide-bot').length).toBeGreaterThan(1);
  });
});
