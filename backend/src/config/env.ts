const exampleJwtSecret = 'replace-with-a-long-random-secret';

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const jwtSecret = env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET debe existir y tener al menos 32 caracteres');
  }
  if (jwtSecret === exampleJwtSecret) {
    throw new Error('JWT_SECRET conserva el valor de ejemplo; configura un secreto aleatorio de al menos 32 caracteres');
  }

  return {
    jwtSecret,
    port: Number(env.PORT ?? 3000),
    corsOrigin: env.CORS_ORIGIN ?? 'http://localhost:5173',
  };
}

export const config = loadConfig();
