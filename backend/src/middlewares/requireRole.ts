import type { RequestHandler } from 'express';
import type { Role } from '../constants';
import { AppError } from '../errors/AppError';

export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'No tienes permiso para realizar esta acción'));
      return;
    }
    next();
  };
}
