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

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function bug(id: number) {
  return {
    id,
    title: `Bug ${id}`,
    status: 'ABIERTO',
    priority: 'ALTA',
    reporter: developer,
    assignee: null,
    createdAt: '2026-12-06T12:00:00.000Z',
    updatedAt: '2026-12-06T12:00:00.000Z',
    closedAt: null,
  };
}

function setup(path: string, getPage: (page: number) => unknown) {
  localStorage.setItem('bugpilot.token', 'token-dev');
  window.history.replaceState({}, '', path);
  const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
    const url = new URL(String(input), 'http://localhost');
    if (url.pathname === '/api/auth/me') return Promise.resolve(jsonResponse(developer));
    if (url.pathname === '/api/users') return Promise.resolve(jsonResponse([developer]));
    if (url.pathname === '/api/bugs')
      return Promise.resolve(getPage(Number(url.searchParams.get('page') ?? 1)));
    return Promise.resolve(jsonResponse([]));
  });
  vi.stubGlobal('fetch', fetchMock);
  render(<App />);
  return fetchMock;
}

describe('lista de bugs', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/bugs');
  });

  it('conserva filtros al cambiar uno y reinicia la pagina', async () => {
    const fetchMock = setup('/bugs?status=ABIERTO&page=3', (page) =>
      jsonResponse({ data: [bug(page === 1 ? 1 : 21)], page, pageSize: 10, total: 25 }),
    );
    const user = userEvent.setup();

    expect(await screen.findAllByRole('link', { name: /Bug 21/ })).not.toHaveLength(0);
    await user.selectOptions(screen.getByLabelText('Prioridad'), 'CRITICA');

    expect(await screen.findAllByRole('link', { name: /Bug 1/ })).not.toHaveLength(0);
    await waitFor(() => {
      const bugRequests = fetchMock.mock.calls
        .map(([input]) => new URL(String(input), 'http://localhost'))
        .filter((url) => url.pathname === '/api/bugs');
      const latestRequest = bugRequests[bugRequests.length - 1];
      expect(latestRequest?.searchParams.get('status')).toBe('ABIERTO');
      expect(latestRequest?.searchParams.get('priority')).toBe('CRITICA');
      expect(latestRequest?.searchParams.get('page')).toBe('1');
    });
  });

  it('avanza y retrocede entre paginas manteniendo el filtro', async () => {
    setup('/bugs?priority=ALTA&page=1', (page) =>
      jsonResponse({ data: [bug(page === 1 ? 1 : page === 2 ? 11 : 21)], page, pageSize: 10, total: 21 }),
    );
    const user = userEvent.setup();

    expect(await screen.findAllByRole('link', { name: /Bug 1/ })).not.toHaveLength(0);
    await user.click(screen.getByRole('button', { name: /Siguiente/ }));
    expect(await screen.findAllByRole('link', { name: /Bug 11/ })).not.toHaveLength(0);
    expect(screen.getByText(/de 3/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Anterior/ }));
    expect(await screen.findAllByRole('link', { name: /Bug 1/ })).not.toHaveLength(0);
  });

  it('vuelve a la ultima pagina con resultados si la pagina solicitada ya no existe', async () => {
    const fetchMock = setup('/bugs?priority=ALTA&page=4', (page) =>
      jsonResponse({ data: page === 4 ? [] : [bug(21)], page, pageSize: 10, total: 21 }),
    );

    expect(await screen.findAllByRole('link', { name: /Bug 21/ })).not.toHaveLength(0);
    expect(screen.getByText(/de 3/)).toBeInTheDocument();
    await waitFor(() => {
      const bugRequests = fetchMock.mock.calls
        .map(([input]) => new URL(String(input), 'http://localhost'))
        .filter((url) => url.pathname === '/api/bugs');
      expect(bugRequests.some((url) => url.searchParams.get('page') === '3')).toBe(true);
    });
  });

  it('muestra el estado vacio cuando no hay bugs ni filtros', async () => {
    setup('/bugs', (page) => jsonResponse({ data: [], page, pageSize: 10, total: 0 }));

    expect(await screen.findByText(/bugs registrados/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Crear el primer bug/ })).toHaveAttribute(
      'href',
      '/bugs/new',
    );
  });

  it('muestra la identidad visual del agente cuando está asignado', async () => {
    const agent = {
      id: 9,
      name: 'Agente IA',
      email: 'agente-ia@bugpilot.dev',
      isAgent: true,
    };
    setup('/bugs', () =>
      jsonResponse({ data: [{ ...bug(1), assignee: agent }], page: 1, pageSize: 10, total: 1 }),
    );

    expect((await screen.findAllByText('Agente IA')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('IA').length).toBeGreaterThan(0);
    expect(document.querySelector('.lucide-bot')).toBeInTheDocument();
  });
});
