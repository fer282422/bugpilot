import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { dashboardSummaryController } from './dashboard.controller';

export const dashboardRouter = Router();
dashboardRouter.get('/summary', authenticate, dashboardSummaryController);
