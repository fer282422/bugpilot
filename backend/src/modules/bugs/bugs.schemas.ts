import { z } from 'zod';
import { BUG_PRIORITY, BUG_STATUS } from '../../constants';

export const bugIdSchema = z.object({ id: z.coerce.number().int().positive() }).strict();
const optionalSteps = z.string().trim().max(5000).nullable().optional();

export const createBugSchema = z
  .object({
    title: z.string().trim().min(5).max(120),
    description: z.string().trim().min(10).max(5000),
    stepsToReproduce: optionalSteps,
    priority: z.enum(BUG_PRIORITY),
  })
  .strict();

export const listBugsSchema = z
  .object({
    status: z.enum(BUG_STATUS).optional(),
    priority: z.enum(BUG_PRIORITY).optional(),
    assigneeId: z.coerce.number().int().positive().optional(),
    reporterId: z.coerce.number().int().positive().optional(),
    q: z.string().trim().min(1).max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(10),
    sort: z.enum(['createdAt', '-createdAt', 'updatedAt', '-updatedAt']).default('-createdAt'),
  })
  .strict();

export const updateBugSchema = z
  .object({
    title: z.string().trim().min(5).max(120).optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    stepsToReproduce: optionalSteps,
    priority: z.enum(BUG_PRIORITY).optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Debe enviar al menos un campo');

export const assignBugSchema = z
  .object({ assigneeId: z.coerce.number().int().positive().nullable() })
  .strict();

export const changeStatusSchema = z
  .object({
    status: z.enum(BUG_STATUS),
    comment: z.string().trim().min(1).max(2000).optional(),
  })
  .strict();

export type CreateBugInput = z.infer<typeof createBugSchema>;
export type ListBugsInput = z.infer<typeof listBugsSchema>;
export type UpdateBugInput = z.infer<typeof updateBugSchema>;
export type AssignBugInput = z.infer<typeof assignBugSchema>;
export type ChangeStatusInput = z.infer<typeof changeStatusSchema>;
