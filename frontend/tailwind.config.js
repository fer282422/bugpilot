/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--canvas)',
        surface: 'var(--surface)',
        subtle: 'var(--subtle)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        line: 'var(--line)',
        control: 'var(--control-border)',
        accent: { DEFAULT: 'var(--accent)', hover: 'var(--accent-hover)' },
        'on-accent': 'var(--on-accent)',
        open: { DEFAULT: 'var(--open)', bg: 'var(--open-bg)' },
        progress: { DEFAULT: 'var(--progress)', bg: 'var(--progress-bg)' },
        resolved: { DEFAULT: 'var(--resolved)', bg: 'var(--resolved-bg)' },
        neutral: { DEFAULT: 'var(--neutral)', bg: 'var(--neutral-bg)' },
        critical: { DEFAULT: 'var(--critical)', bg: 'var(--critical-bg)' },
        warning: { DEFAULT: 'var(--warning)', bg: 'var(--warning-bg)' },
        high: { DEFAULT: 'var(--high)', bg: 'var(--high-bg)' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      fontSize: {
        'page-sm': ['1.5rem', '1.875rem'],
        page: ['1.75rem', '2.125rem'],
        metric: ['2rem', '2.375rem'],
      },
      borderRadius: { control: '6px', panel: '12px', badge: '999px' },
      boxShadow: { card: 'var(--card-shadow)', overlay: 'var(--overlay-shadow)' },
    },
  },
  plugins: [],
};
