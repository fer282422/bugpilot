import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../config/env';

describe('environment configuration', () => {
  it('rejects the example JWT secret with a clear error', () => {
    expect(() => loadConfig({ JWT_SECRET: 'replace-with-a-long-random-secret' })).toThrow(
      'JWT_SECRET conserva el valor de ejemplo',
    );
  });

  it('accepts a configured random JWT secret', () => {
    expect(loadConfig({ JWT_SECRET: 'a-secure-random-secret-with-more-than-32-chars' }).jwtSecret).toBe(
      'a-secure-random-secret-with-more-than-32-chars',
    );
  });
});
