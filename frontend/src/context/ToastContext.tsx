import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Button } from '../components/ui';

export type ToastType = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}
interface ToastContextValue {
  showToast: (type: ToastType, message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const showToast = useCallback((type: ToastType, message: string) => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { id, type, message }]);
  }, []);
  const removeToast = useCallback(
    (id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)),
    [],
  );

  useEffect(() => {
    const timers = toasts
      .filter((toast) => toast.type !== 'error')
      .map((toast) => window.setTimeout(() => removeToast(toast.id), 5000));
    return () => timers.forEach(window.clearTimeout);
  }, [toasts, removeToast]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        className="fixed right-4 top-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
        aria-live="polite"
        aria-relevant="additions"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
            className={`flex items-start justify-between gap-3 rounded-md border p-4 shadow-lg ${toast.type === 'success' ? 'border-green-300 bg-green-50 text-green-800' : toast.type === 'error' ? 'border-red-300 bg-red-50 text-red-800' : 'border-blue-300 bg-blue-50 text-blue-900'}`}
          >
            <p>{toast.message}</p>
            <Button
              type="button"
              variant="ghost"
              aria-label="Cerrar aviso"
              className="min-h-8 min-w-8 px-2 py-1"
              onClick={() => removeToast(toast.id)}
            >
              ×
            </Button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast debe usarse dentro de ToastProvider');
  return value;
}
