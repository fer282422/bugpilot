import type { RequestHandler } from 'express';
import { listHistory } from './history.service';

export const listHistoryController: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await listHistory(Number(req.params.id)));
  } catch (error) {
    next(error);
  }
};
