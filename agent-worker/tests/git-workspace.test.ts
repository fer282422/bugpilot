import { describe, expect, it } from 'vitest';
import { assertPathsWithinDemoApp } from '../src/git-workspace.js';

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
});
