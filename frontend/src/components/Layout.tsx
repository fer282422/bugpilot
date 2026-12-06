import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ROLE_LABELS } from '../utils/labels';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from './ui';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-blue-600 ${isActive ? 'bg-blue-100 text-blue-900' : 'text-gray-700 hover:bg-gray-100'}`;

export function Layout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const state = location.state as { notice?: string } | null;
    if (state?.notice) {
      showToast('info', state.notice);
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
  }, [location.pathname, location.search, location.state, navigate, showToast]);

  function signOut() {
    logout();
    navigate('/login', { replace: true });
    showToast('info', 'Has cerrado sesión.');
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <a
        href="#contenido"
        className="sr-only z-50 rounded bg-white p-3 text-blue-800 focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Saltar al contenido
      </a>
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <Link to="/" className="text-xl font-bold text-blue-800">
            BugPilot
          </Link>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="nav-principal"
            onClick={() => setMenuOpen((open) => !open)}
            className="min-h-10 rounded-md border border-gray-300 px-3 text-sm font-medium md:hidden"
          >
            Menú
          </button>
          <nav
            id="nav-principal"
            aria-label="Principal"
            className={`${menuOpen ? 'flex' : 'hidden'} order-3 w-full flex-col gap-1 md:order-none md:flex md:w-auto md:flex-row`}
          >
            <NavLink to="/" end className={linkClass} onClick={() => setMenuOpen(false)}>
              Dashboard
            </NavLink>
            <NavLink to="/bugs" className={linkClass} onClick={() => setMenuOpen(false)}>
              Bugs
            </NavLink>
            {user?.role === 'ADMIN' && (
              <NavLink to="/admin/users" className={linkClass} onClick={() => setMenuOpen(false)}>
                Usuarios
              </NavLink>
            )}
          </nav>
          {user && (
            <div className="ml-auto flex items-center gap-3 text-sm md:ml-0">
              <span className="hidden text-gray-700 sm:inline">
                {user.name}{' '}
                <span className="rounded-full bg-gray-100 px-2 py-1 text-xs">
                  {ROLE_LABELS[user.role]}
                </span>
              </span>
              <Button variant="secondary" onClick={signOut}>
                Cerrar sesión
              </Button>
            </div>
          )}
        </div>
      </header>
      <main id="contenido" tabIndex={-1} className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
        <Outlet />
      </main>
    </div>
  );
}
