const THEME_KEY = 'bugpilot-theme';
const THEME_CHANGE = 'bugpilot-theme-change';

type Theme = 'light' | 'dark';
let preference: Theme | undefined;

export function getTheme(): Theme {
  return preference ?? (window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light');
}

function applyTheme() {
  const isDark = getTheme() === 'dark';
  document.documentElement.classList.toggle('dark', isDark);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', isDark ? '#101b2b' : '#f5f8fc');
  window.dispatchEvent(new Event(THEME_CHANGE));
}

function readPreference() {
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    preference = stored === 'dark' || stored === 'light' ? stored : undefined;
  } catch {
    // The current choice still works when storage is unavailable.
  }
}

export function initializeTheme() {
  const systemTheme = window.matchMedia?.('(prefers-color-scheme: dark)');
  const syncPreference = () => {
    readPreference();
    applyTheme();
  };
  const syncStorage = (event: StorageEvent) => {
    if (event.key === THEME_KEY || event.key === null) syncPreference();
  };
  syncPreference();
  systemTheme?.addEventListener('change', applyTheme);
  window.addEventListener('storage', syncStorage);
  return () => {
    systemTheme?.removeEventListener('change', applyTheme);
    window.removeEventListener('storage', syncStorage);
  };
}

export function toggleTheme() {
  preference = getTheme() === 'dark' ? 'light' : 'dark';
  try {
    window.localStorage.setItem(THEME_KEY, preference);
  } catch {
    // The choice remains active for the current session.
  }
  applyTheme();
}

export function subscribeToTheme(listener: () => void) {
  window.addEventListener(THEME_CHANGE, listener);
  return () => window.removeEventListener(THEME_CHANGE, listener);
}
