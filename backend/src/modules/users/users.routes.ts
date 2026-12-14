import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { requireRole } from '../../middlewares/requireRole';
import { validate } from '../../middlewares/validate';
import { createUserController, listUsersController, updateUserController } from './users.controller';
import { createUserSchema, listUsersSchema, updateUserSchema, userIdSchema } from './users.schemas';

export const usersRouter = Router();
usersRouter.get('/', authenticate, validate({ query: listUsersSchema }), listUsersController);
usersRouter.post('/', authenticate, requireRole('ADMIN'), validate({ body: createUserSchema }), createUserController);
usersRouter.patch(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  validate({ params: userIdSchema, body: updateUserSchema }),
  updateUserController,
);
