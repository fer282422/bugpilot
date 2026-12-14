import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { realpathSync } from 'node:fs';

const projectRoot = process.cwd();

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    fs: { allow: [projectRoot, realpathSync(projectRoot)] },
    proxy: {
      '/api': process.env.BUGPILOT_API_PROXY_TARGET ?? 'http://localhost:3000',
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/recharts/') || id.includes('/node_modules/d3-'))
            return 'charts';
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    environmentOptions: { jsdom: { url: 'http://localhost' } },
    setupFiles: './src/test/setup.ts',
    css: true,
    clearMocks: true,
  },
});
