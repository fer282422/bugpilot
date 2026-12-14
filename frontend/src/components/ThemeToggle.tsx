import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import { getTheme, subscribeToTheme, toggleTheme } from '../utils/theme';

export function ThemeToggle() {
  const isDark = useSyncExternalStore(subscribeToTheme, getTheme) === 'dark';
  const Icon = isDark ? Sun : Moon;
  return (
    <button
      type="button"
      aria-pressed={isDark}
      onClick={toggleTheme}
      className="action w-full justify-start border border-line bg-surface text-ink hover:bg-subtle"
    >
      <Icon size={20} aria-hidden="true" />
      Modo oscuro
    </button>
  );
}
