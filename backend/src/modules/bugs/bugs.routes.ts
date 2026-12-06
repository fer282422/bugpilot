import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { validate } from '../../middlewares/validate';
import { createBugController, getBugController, listBugsController } from './bugs.controller';
import { bugIdSchema, createBugSchema, listBugsSchema } from './bugs.schemas';

export const bugsRouter = Router();
bugsRouter.get('/', authenticate, validate({ query: listBugsSchema }), listBugsController);
bugsRouter.post('/', authenticate, validate({ body: createBugSchema }), createBugController);
bugsRouter.get('/:id', authenticate, validate({ params: bugIdSchema }), getBugController);
