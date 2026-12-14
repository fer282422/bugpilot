import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { validate } from '../../middlewares/validate';
import { requireRole } from '../../middlewares/requireRole';
import {
  assignBugController,
  changeBugStatusController,
  createBugController,
  getBugController,
  listBugsController,
  updateBugController,
} from './bugs.controller';
import {
  assignBugSchema,
  bugIdSchema,
  changeStatusSchema,
  createBugSchema,
  listBugsSchema,
  updateBugSchema,
} from './bugs.schemas';

export const bugsRouter = Router();
bugsRouter.get('/', authenticate, validate({ query: listBugsSchema }), listBugsController);
bugsRouter.post('/', authenticate, validate({ body: createBugSchema }), createBugController);
bugsRouter.patch(
  '/:id',
  authenticate,
  validate({ params: bugIdSchema, body: updateBugSchema }),
  updateBugController,
);
bugsRouter.patch(
  '/:id/assign',
  authenticate,
  requireRole('ADMIN'),
  validate({ params: bugIdSchema, body: assignBugSchema }),
  assignBugController,
);
bugsRouter.patch(
  '/:id/status',
  authenticate,
  validate({ params: bugIdSchema, body: changeStatusSchema }),
  changeBugStatusController,
);
bugsRouter.get('/:id', authenticate, validate({ params: bugIdSchema }), getBugController);
