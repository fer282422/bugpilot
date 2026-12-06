import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { validate } from '../../middlewares/validate';
import { loginController, meController } from './auth.controller';
import { loginSchema } from './auth.schemas';

export const authRouter = Router();
authRouter.post('/login', validate({ body: loginSchema }), loginController);
authRouter.get('/me', authenticate, meController);
