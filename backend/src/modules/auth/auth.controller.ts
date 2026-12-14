import type { RequestHandler } from 'express';
import { login } from './auth.service';

export const loginController: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json(await login(req.body, req.header('X-BugPilot-Client')));
  } catch (error) {
    next(error);
  }
};

export const meController: RequestHandler = (req, res) => {
  res.status(200).json(req.user);
};
