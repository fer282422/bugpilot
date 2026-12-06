import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { validate } from '../../middlewares/validate';
import { bugIdSchema } from '../bugs/bugs.schemas';
import { createCommentController, listCommentsController } from './comments.controller';
import { createCommentSchema } from './comments.schemas';

export const commentsRouter = Router();
commentsRouter.get('/:id/comments', authenticate, validate({ params: bugIdSchema }), listCommentsController);
commentsRouter.post(
  '/:id/comments',
  authenticate,
  validate({ params: bugIdSchema, body: createCommentSchema }),
  createCommentController,
);
