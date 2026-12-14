import jwt from 'jsonwebtoken';
import type { RequestHandler } from 'express';
import { config } from '../config/env';
import { prisma } from '../config/prisma';
import { AppError } from '../errors/AppError';

interface TokenPayload extends jwt.JwtPayload {
  sub: string;
}

export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.header('authorization');
    if (!header?.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Autenticación requerida');
    }

    let payload: TokenPayload;
    try {
      const decoded = jwt.verify(header.slice(7), config.jwtSecret);
      if (typeof decoded === 'string' || typeof decoded.sub !== 'string') throw new Error('invalid');
      payload = decoded as TokenPayload;
    } catch {
      throw new AppError(401, 'UNAUTHORIZED', 'Autenticación requerida');
    }

    const userId = Number(payload.sub);
    const user = Number.isInteger(userId)
      ? await prisma.user.findUnique({ where: { id: userId } })
      : null;
    if (!user || !user.active) {
      throw new AppError(401, 'UNAUTHORIZED', 'Autenticación requerida');
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as 'ADMIN' | 'DEVELOPER',
      active: user.active,
      isAgent: user.isAgent,
      createdAt: user.createdAt,
    };
    next();
  } catch (error) {
    next(error);
  }
};
