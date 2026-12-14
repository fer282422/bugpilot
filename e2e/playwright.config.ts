import { randomBytes } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';

const backendUrl = 'http://127.0.0.1:3100';
const frontendUrl = 'http://127.0.0.1:5273';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: frontendUrl,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      name: 'API',
      cwd: '../backend',
      command: [
        'npx --no-install prisma migrate deploy --schema prisma/schema.prisma',
        'npx --no-install prisma generate --schema prisma/schema.prisma',
        'npm run seed',
        'node --import tsx src/server.ts',
      ].join(' && '),
      url: `${backendUrl}/api/health`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        DATABASE_URL: 'file:./e2e.db', // Ruta relativa a backend/prisma/schema.prisma.
        PORT: '3100',
        CORS_ORIGIN: frontendUrl,
        JWT_SECRET: randomBytes(32).toString('hex'),
      },
    },
    {
      name: 'Vite',
      cwd: '../frontend',
      command: 'npx --no-install vite --host 127.0.0.1 --port 5273 --strictPort',
      url: frontendUrl,
      reuseExistingServer: false,
      env: { BUGPILOT_API_PROXY_TARGET: backendUrl },
    },
  ],
});
