import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, api, TOKEN_KEY } from '../api/client';
import type { LoginInput, User } from '../api/types';
import { useToast } from './ToastContext';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    api
      .me()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((reason: unknown) => {
        if (reason instanceof ApiError && reason.status === 401) {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem('bugpilot.user');
        } else if (reason instanceof ApiError && (reason.status === 0 || reason.status >= 500)) {
          showToast(
            'error',
            'No se pudo validar tu sesión por un problema de conexión. Conservamos el token; recarga la página para intentarlo de nuevo.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  useEffect(() => {
    function onUnauthorized() {
      setUser(null);
      setLoading(false);
      navigate('/login', {
        replace: true,
        state: { notice: 'Tu sesión expiró. Inicia sesión de nuevo.' },
      });
    }
    window.addEventListener('bugpilot:unauthorized', onUnauthorized);
    return () => window.removeEventListener('bugpilot:unauthorized', onUnauthorized);
  }, [navigate]);

  const login = useCallback(async (input: LoginInput) => {
    const result = await api.login(input);
    localStorage.setItem(TOKEN_KEY, result.token);
    localStorage.setItem('bugpilot.user', JSON.stringify(result.user));
    setUser(result.user);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('bugpilot.user');
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return value;
}
