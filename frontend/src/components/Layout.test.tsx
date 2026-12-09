import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Layout } from './Layout';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      name: 'Admin BugPilot',
      email: 'admin@bugpilot.dev',
      role: 'ADMIN',
      active: true,
      createdAt: '2026-12-06T10:00:00.000Z',
    },
    logout: vi.fn(),
  }),
}));

vi.mock('../context/ToastContext', () => {
  const showToast = vi.fn();
  return { useToast: () => ({ showToast }) };
});

function renderLayout() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Layout />
    </MemoryRouter>,
  );
}

describe('layout', () => {
  beforeEach(() => {
    localStorage.removeItem('bugpilot-theme');
    document.documentElement.classList.remove('dark');
  });

  it('integra la identidad, navegación por rol y selector de tema', () => {
    renderLayout();

    expect(screen.getAllByRole('link', { name: 'BugPilot' })).toHaveLength(2);
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Usuarios' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Modo oscuro' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('expone el estado del menú móvil y recuerda el tema elegido', () => {
    renderLayout();

    const menuButton = screen.getByRole('button', { name: 'Menú' });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Modo oscuro' }));
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem('bugpilot-theme')).toBe('dark');
  });
});
