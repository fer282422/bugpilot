import cors from 'cors';
import express from 'express';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';
import { config } from './config/env';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { authRouter } from './modules/auth/auth.routes';
import { usersRouter } from './modules/users/users.routes';
import { bugsRouter } from './modules/bugs/bugs.routes';
import { commentsRouter } from './modules/comments/comments.routes';
import { historyRouter } from './modules/history/history.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';

const openApiDocument = parse(
  readFileSync(path.resolve(process.cwd(), 'src/docs/openapi.yaml'), 'utf8'),
);

export const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json());
app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/bugs', bugsRouter);
app.use('/api/bugs', commentsRouter);
app.use('/api/bugs', historyRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
app.use('/api', notFoundHandler);
app.use(errorHandler);
