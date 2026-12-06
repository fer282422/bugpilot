import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { validate } from '../../middlewares/validate';
import { bugIdSchema } from '../bugs/bugs.schemas';
import { listHistoryController } from './history.controller';

export const historyRouter = Router();
historyRouter.get('/:id/history', authenticate, validate({ params: bugIdSchema }), listHistoryController);
