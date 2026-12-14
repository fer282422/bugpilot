import { render, screen, within } from '@testing-library/react';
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
const developer = {
  id: 2,
  name: 'Ana Dev',
  email: 'ana@bugpilot.dev',
  role: 'DEVELOPER' as const,
  active: true,
  createdAt: '2026-12-06T10:00:00.000Z',
};

describe('administración de usuarios', () => {
  beforeEach(() => {
    localStorage.setItem('bugpilot.token', 'admin-token');
    window.history.replaceState({}, '', '/admin/users');
  });

  it('crea un usuario developer y oculta controles en la fila propia', async () => {
    const users = [admin, developer];
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input), 'http://localhost').pathname;
      const method = init?.method ?? 'GET';
      if (path === '/api/auth/me')
        return Promise.resolve(new Response(JSON.stringify(admin), { status: 200 }));
      if (path === '/api/users' && method === 'POST') {
        const payload = JSON.parse(String(init?.body)) as {
          name: string;
          email: string;
          role: 'ADMIN' | 'DEVELOPER';
        };
        const created = {
          ...developer,
          id: 3,
          name: payload.name,
          email: payload.email,
          role: payload.role,
        };
        users.push(created);
        return Promise.resolve(new Response(JSON.stringify(created), { status: 201 }));
      }
      return Promise.resolve(new Response(JSON.stringify(users), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeInTheDocument();
    expect(await screen.findAllByRole('combobox', { name: 'Rol de Ana Dev' })).toHaveLength(2);
    expect(screen.getAllByText('(tú)').length).toBeGreaterThan(0);
    expect(screen.queryAllByRole('combobox', { name: 'Rol de Admin' })).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: '+ Nuevo usuario' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByRole('textbox', { name: 'Nombre' }), 'Diego QA');
    await user.type(dialog.getByRole('textbox', { name: /Correo electr/ }), 'diego@bugpilot.dev');
    await user.type(dialog.getByLabelText(/Contrase/), 'Dev12345!');
    expect(dialog.getByRole('combobox', { name: 'Rol' })).toHaveValue('DEVELOPER');
    await user.click(screen.getByRole('button', { name: 'Crear' }));

    expect((await screen.findAllByText('diego@bugpilot.dev')).length).toBeGreaterThan(0);
    expect(await screen.findByRole('status')).toHaveTextContent('Usuario creado correctamente.');
    const createCall = fetchMock.mock.calls.find(
      ([input, init]) =>
        new URL(String(input), 'http://localhost').pathname === '/api/users' &&
        init?.method === 'POST',
    );
    expect(JSON.parse(String(createCall?.[1]?.body))).toMatchObject({
      name: 'Diego QA',
      email: 'diego@bugpilot.dev',
      role: 'DEVELOPER',
    });
  });
});
