import type { RequestHandler } from 'express';
import { getDashboardSummary } from './dashboard.service';

export const dashboardSummaryController: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await getDashboardSummary(req.user!));
  } catch (error) {
    next(error);
  }
};
