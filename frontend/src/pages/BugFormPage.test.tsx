import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

describe('formulario de bug', () => {
  beforeEach(() => {
    localStorage.setItem('bugpilot.token', 'token-dev');
    window.history.replaceState({}, '', '/bugs/new');
  });

  it('muestra las validaciones de título, descripción y prioridad', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(developer), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole('heading', { name: 'Nuevo bug' });
    await user.type(screen.getByLabelText('Título *'), 'Bug');
    await user.type(screen.getByLabelText('Descripción *'), 'Falla');
    await user.click(screen.getByRole('button', { name: 'Crear bug' }));

    expect(screen.getByText('El título debe tener al menos 5 caracteres.')).toBeInTheDocument();
    expect(
      screen.getByText('La descripción debe tener al menos 10 caracteres.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Selecciona una prioridad.')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
