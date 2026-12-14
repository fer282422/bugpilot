import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

    expect(screen.getByRole('banner')).toHaveTextContent('Admin BugPilot');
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

  it('abre el menú móvil como diálogo modal y enfoca la navegación', () => {
    renderLayout();

    fireEvent.click(screen.getByRole('button', { name: 'Menú' }));

    const panel = screen.getByRole('dialog', { name: 'Menú principal' });
    expect(panel).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveFocus();
  });

  it('vuelve inerte el contenido de fondo mientras el diálogo está abierto', () => {
    renderLayout();

    fireEvent.click(screen.getByRole('button', { name: 'Menú' }));

    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute('inert');
    expect(screen.getByRole('banner')).toHaveAttribute('inert');
    expect(screen.getByRole('main').parentElement).toHaveAttribute('inert');
  });

  it('atrapa el foco dentro del menú al tabular y al retroceder', async () => {
    renderLayout();
    const user = userEvent.setup();

    fireEvent.click(screen.getByRole('button', { name: 'Menú' }));

    const panel = within(screen.getByRole('dialog'));
    const first = panel.getByRole('link', { name: 'BugPilot' });
    const last = panel.getByRole('button', { name: 'Cerrar sesión' });

    last.focus();
    await user.tab();
    expect(first).toHaveFocus();

    first.focus();
    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it('cierra el menú con Escape y devuelve el foco al botón que lo abrió', () => {
    renderLayout();

    const menuButton = screen.getByRole('button', { name: 'Menú' });
    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    expect(menuButton).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('main').parentElement).not.toHaveAttribute('inert');
  });
});
