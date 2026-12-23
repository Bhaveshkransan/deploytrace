import { z } from 'zod';

const serviceFields = {
  name: z.string().trim().min(2).max(80),
  environment: z.enum(['development', 'staging', 'production']),
  healthUrl: z.string().url().max(2048),
};

export const createServiceSchema = z.object(serviceFields).strict();

export const updateServiceSchema = z
  .object(serviceFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one service field must be provided.',
  });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const checksQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.string().datetime({ offset: true }).optional(),
});
