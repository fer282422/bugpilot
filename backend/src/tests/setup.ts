process.env.DATABASE_URL ??= 'file:./test.db';
process.env.JWT_SECRET ??= 'test-secret-that-is-at-least-32-characters-long';
process.env.PORT ??= '3000';
process.env.CORS_ORIGIN ??= 'http://localhost:5173';
