import { describe, expect, it } from 'vitest';
import {
  assertBranchPathsWithinDemoApp,
  assertDemoAppScriptsUnchanged,
  assertPathsWithinDemoApp,
} from '../src/git-workspace.js';

describe('límite de archivos del worker (RN-18)', () => {
  it('permite únicamente rutas dentro de demo-app/', () => {
    expect(() =>
      assertPathsWithinDemoApp(['demo-app/src/app.ts', 'demo-app/tests/cart.test.ts']),
    ).not.toThrow();
  });

  it.each([
    ['backend/src/app.ts'],
    ['demo-app/../../.env'],
    ['C:\\Users\\demo\\secret.txt'],
    ['demo-app/archivo\nmalicioso.ts'],
  ])('rechaza la ruta %s', (file) => {
    expect(() => assertPathsWithinDemoApp([file])).toThrow('fuera de demo-app');
  });

  it('permite commits y cambios staged únicamente dentro de demo-app/', () => {
    expect(() =>
      assertBranchPathsWithinDemoApp(['demo-app/src/app.ts'], ['demo-app/tests/app.test.ts']),
    ).not.toThrow();
  });

  it.each([
    [['backend/src/app.ts'], ['demo-app/src/app.ts']],
    [['demo-app/src/app.ts'], ['.env']],
  ])('rechaza cambios fuera de demo-app/ en el rango committed o staged', (committed, staged) => {
    expect(() => assertBranchPathsWithinDemoApp(committed, staged)).toThrow('fuera de demo-app');
  });
});

describe('scripts de demo-app', () => {
  const original = JSON.stringify({ scripts: { dev: 'node src/server.js', test: 'vitest run' } });

  it('acepta el package.json original y cambios ajenos a scripts', () => {
    expect(() => assertDemoAppScriptsUnchanged(original, JSON.stringify({
      scripts: { test: 'vitest run', dev: 'node src/server.js' },
      description: 'Updated by the coder',
    }))).not.toThrow();
  });

  it('rechaza scripts agregados o modificados por el coder', () => {
    expect(() => assertDemoAppScriptsUnchanged(original, JSON.stringify({
      scripts: { dev: 'node src/server.js', test: 'node exfiltrate.js' },
    }))).toThrow('no puede cambiar los scripts');
  });
});
