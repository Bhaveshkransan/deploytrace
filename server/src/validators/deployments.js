import { z } from 'zod';

export const createDeploymentSchema = z
  .object({
    version: z.string().trim().min(1).max(80),
    commitSha: z
      .string()
      .trim()
      .regex(
        /^[a-f0-9]{7,40}$/i,
        'Commit SHA must contain 7 to 40 hexadecimal characters.',
      )
      .optional(),
    message: z.string().trim().max(1000).optional(),
    deployedAt: z
      .string()
      .datetime({ offset: true })
      .refine((value) => Date.parse(value) <= Date.now(), {
        message: 'Deployment time cannot be in the future.',
      })
      .optional(),
  })
  .strict();
