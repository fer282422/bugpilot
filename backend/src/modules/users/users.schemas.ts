import { z } from 'zod';
import { ROLES } from '../../constants';

export const userIdSchema = z.object({ id: z.coerce.number().int().positive() }).strict();
export const listUsersSchema = z
  .object({ active: z.enum(['true', 'false']).optional() })
  .strict()
  .transform((query) => ({ active: query.active === undefined ? undefined : query.active === 'true' }));
export const createUserSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().transform((value) => value.toLowerCase()),
    password: z.string().min(8).max(128),
    role: z.enum(ROLES),
  })
  .strict();
export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    role: z.enum(ROLES).optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Debe enviar al menos un campo');

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
