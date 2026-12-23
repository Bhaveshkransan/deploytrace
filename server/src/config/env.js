import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

dotenv.config({
  path: fileURLToPath(new URL('../../../.env', import.meta.url)),
});

export const environmentSchema = z.object({
  PORT: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(65535))
    .default('4000'),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  MONGODB_URI: z.string().refine(
    (value) => {
      try {
        return ['mongodb:', 'mongodb+srv:'].includes(new URL(value).protocol);
      } catch {
        return false;
      }
    },
    { message: 'MONGODB_URI must be a valid MongoDB connection URI.' },
  ),
  JWT_SECRET: z.string().min(32),
  CLIENT_URL: z.string().url(),
  ALLOW_PRIVATE_URLS: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .default('false'),
  ENABLE_LOCAL_DEMO: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .default('false'),
  LOCAL_DEMO_HEALTH_URL: z.string().url().optional(),
  ENABLE_MONITORING: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .default('true'),
  MONITORING_INTERVAL_MS: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1000).max(86400000))
    .default('30000'),
  MONITORING_TIMEOUT_MS: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(100).max(30000))
    .default('5000'),
  MONITORING_CONCURRENCY: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(25))
    .default('5'),
});

export function parseEnvironment(environment = process.env) {
  return environmentSchema.parse(environment);
}
