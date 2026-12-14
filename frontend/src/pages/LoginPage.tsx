import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { Button, ErrorAlert, Input } from '../components/ui';
import { Logo } from '../components/Logo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { getFieldErrors } from '../api/client';

function getMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const initialNotice = (location.state as { notice?: string } | null)?.notice;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialNotice ?? '');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const errorRef = useRef<HTMLDivElement>(null);
  const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;

  useEffect(() => {
    document.title = 'Iniciar sesión · BugPilot';
  }, []);

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (!email.trim()) errors.email = 'El correo es obligatorio.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      errors.email = 'Ingresa un correo válido.';
    if (!password) errors.password = 'La contraseña es obligatoria.';
    return errors;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate();
    setFieldErrors(errors);
    setError('');
    if (Object.keys(errors).length) return;
    setLoading(true);
    try {
      await login({ email: email.trim(), password });
      navigate(from ? `${from.pathname ?? '/'}${from.search ?? ''}` : '/', { replace: true });
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 400)
        setFieldErrors(getFieldErrors(reason.details));
      setError(getMessage(reason));
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center bg-canvas p-4 sm:p-6">
      <div className="absolute right-4 top-4 w-40 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>
      <main className="w-full max-w-md space-y-6 pt-14">
        <header className="text-center">
          <Link to="/login" className="inline-flex items-center gap-3 text-3xl font-bold text-ink">
            <Logo size={48} />
            BugPilot
          </Link>
          <p className="mt-2 text-muted">Gestión de bugs para tu equipo</p>
        </header>
        <section className="panel p-6 shadow-card sm:p-8">
          <h1 className="mb-5 text-2xl font-semibold">Iniciar sesión</h1>
          <p className="mb-4 text-sm text-gray-600">Los campos con * son obligatorios.</p>
          {error && (
            <div ref={errorRef} tabIndex={-1} className="mb-4 outline-none">
              <ErrorAlert message={error} />
            </div>
          )}
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <Input
              label="Correo electrónico"
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              disabled={loading}
              error={fieldErrors.email}
              onChange={(event) => {
                setEmail(event.target.value);
                setFieldErrors((current) => ({ ...current, email: '' }));
              }}
              onBlur={() => {
                if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
                  setFieldErrors((current) => ({ ...current, email: 'Ingresa un correo válido.' }));
              }}
            />
            <div className="space-y-2">
              <Input
                label="Contraseña"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                required
                value={password}
                disabled={loading}
                error={fieldErrors.password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setFieldErrors((current) => ({ ...current, password: '' }));
                }}
              />
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((shown) => !shown)}
                className="min-h-10 rounded-md px-3 text-sm text-blue-800 underline"
              >
                {showPassword ? 'Ocultar' : 'Ver'} contraseña
              </button>
            </div>
            <Button type="submit" loading={loading} loadingText="Ingresando…" className="w-full">
              Iniciar sesión
            </Button>
          </form>
        </section>
      </main>
    </div>
  );
}
