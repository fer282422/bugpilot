import { useEffect, useRef, useState } from 'react';
import { Bug, LayoutDashboard, LogOut, Menu, Users, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ROLE_LABELS } from '../utils/labels';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from './ui';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

const navItems = [
  { to: '/', label: 'Dashboard', Icon: LayoutDashboard, end: true },
  { to: '/bugs', label: 'Bugs', Icon: Bug, end: false },
];

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function getFocusableElements(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
}

export function Layout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);
  const menuPanelRef = useRef<HTMLElement>(null);
  const skipLinkRef = useRef<HTMLAnchorElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const pageContentRef = useRef<HTMLDivElement>(null);
  const menuWasOpenRef = useRef(false);

  useEffect(() => {
    const state = location.state as { notice?: string } | null;
    if (state?.notice) {
      showToast('info', state.notice);
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
    setMenuOpen(false);
  }, [location.pathname, location.search, location.state, navigate, showToast]);

  useEffect(() => {
    if (!menuOpen) {
      if (menuWasOpenRef.current) {
        menuButtonRef.current?.focus();
        menuWasOpenRef.current = false;
      }
      return;
    }

    menuWasOpenRef.current = true;
    const background = [skipLinkRef.current, headerRef.current, pageContentRef.current];
    background.forEach((element) => element?.setAttribute('inert', ''));
    firstLinkRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !menuPanelRef.current) return;

      const focusable = getFocusableElements(menuPanelRef.current);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const isInside = active instanceof HTMLElement && menuPanelRef.current.contains(active);

      if (event.shiftKey && (!isInside || active === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!isInside || active === last)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      background.forEach((element) => element?.removeAttribute('inert'));
    };
  }, [menuOpen]);

  function closeMenu() {
    setMenuOpen(false);
  }

  function signOut() {
    logout();
    navigate('/login', { replace: true });
    showToast('info', 'Has cerrado sesión.');
  }

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 items-center gap-3 rounded-control px-3 text-sm font-semibold transition-colors ${
      isActive ? 'bg-accent text-on-accent' : 'text-muted hover:bg-subtle hover:text-ink'
    }`;

  return (
    <div className="min-h-screen bg-canvas text-ink md:flex">
      <a ref={skipLinkRef} href="#contenido" className="skip-link">
        Saltar al contenido
      </a>

      {menuOpen && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          aria-label="Cerrar menú"
          className="fixed inset-0 z-30 bg-slate-950/50 md:hidden"
          onClick={closeMenu}
        />
      )}

      <aside
        ref={menuPanelRef}
        role={menuOpen ? 'dialog' : undefined}
        aria-modal={menuOpen ? true : undefined}
        aria-label={menuOpen ? 'Menú principal' : undefined}
        className={`${menuOpen ? 'flex' : 'hidden'} fixed inset-y-0 left-0 z-40 w-[min(18rem,calc(100vw-2.5rem))] flex-col border-r border-line bg-surface p-4 shadow-overlay md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:shadow-none`}
      >
        <Link to="/" aria-label="BugPilot" className="flex items-center gap-3 px-2 py-3">
          <Logo size={40} />
          <span className="text-xl font-semibold tracking-tight text-ink">BugPilot</span>
        </Link>

        <nav id="nav-principal" aria-label="Principal" className="mt-8 space-y-1">
          {navItems.map(({ to, label, Icon, end }, index) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              ref={index === 0 ? firstLinkRef : undefined}
              className={navClass}
              onClick={closeMenu}
            >
              <Icon size={20} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
          {user?.role === 'ADMIN' && (
            <NavLink to="/admin/users" className={navClass} onClick={closeMenu}>
              <Users size={20} aria-hidden="true" />
              Usuarios
            </NavLink>
          )}
        </nav>

        <div className="mt-auto space-y-3 border-t border-line pt-4">
          <ThemeToggle />
          <Button variant="secondary" onClick={signOut} className="w-full justify-start">
            <LogOut size={18} aria-hidden="true" />
            Cerrar sesión
          </Button>
        </div>
      </aside>

      <div ref={pageContentRef} className="min-w-0 flex-1">
        <header
          ref={headerRef}
          className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b border-line bg-surface px-4 md:justify-end"
        >
          <Link
            to="/"
            aria-label="BugPilot"
            className="flex shrink-0 items-center gap-2 font-semibold text-ink md:hidden"
          >
            <Logo size={34} />
            <span>BugPilot</span>
          </Link>
          {user && (
            <div className="flex min-w-0 flex-1 items-center gap-3 md:flex-initial">
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-on-accent"
                aria-hidden="true"
              >
                {user.name.slice(0, 1).toLocaleUpperCase('es')}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
                <span className="block text-xs text-muted">{ROLE_LABELS[user.role]}</span>
              </span>
            </div>
          )}
          <button
            ref={menuButtonRef}
            type="button"
            aria-expanded={menuOpen}
            aria-controls="nav-principal"
            onClick={() => setMenuOpen((open) => !open)}
            className="action shrink-0 border border-line bg-surface text-ink md:hidden"
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            Menú
          </button>
        </header>
        <main
          id="contenido"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
