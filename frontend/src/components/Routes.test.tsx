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
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(developer), { status: 200 })));
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent('No tienes permiso para acceder a esa sección.');
    expect(screen.queryByRole('heading', { name: 'Usuarios' })).not.toBeInTheDocument();
  });
});
