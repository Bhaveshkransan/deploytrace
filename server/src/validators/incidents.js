import { z } from 'zod';

const severity = z.enum(['low', 'medium', 'high', 'critical']);
const status = z.enum(['open', 'investigating', 'resolved']);

export const createIncidentSchema = z
  .object({
    serviceId: z.string().regex(/^[a-f0-9]{24}$/i),
    title: z.string().trim().min(2).max(120),
    severity: severity.default('medium'),
    failureReason: z.string().trim().max(120).optional(),
    startedAt: z
      .string()
      .datetime({ offset: true })
      .refine((value) => Date.parse(value) <= Date.now(), {
        message: 'Incident start time cannot be in the future.',
      })
      .optional(),
  })
  .strict();

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),
    severity: severity.optional(),
    status: status.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one incident field must be provided.',
  });

export const incidentNoteSchema = z
  .object({
    message: z.string().trim().min(1).max(2000),
  })
  .strict();

export const incidentListSchema = z
  .object({
    status: status.optional(),
    severity: severity.optional(),
    serviceId: z.string().optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();
