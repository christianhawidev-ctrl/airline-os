import { config as loadDotEnv } from 'dotenv';
import { z } from 'zod';

// CLI tools and web runtime share the same non-secret local template. Existing process env wins.
loadDotEnv({ path: ['.env.local', '.env'], quiet: true });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().url().optional(),
  DATABASE_REQUIRED: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  DATABASE_SCHEMA_VERSION: z.string().regex(/^\d+_[a-z0-9_-]+$/).default('0001_foundation'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  APP_VERSION: z.string().default('0.1.0'),
}).superRefine((value, ctx) => {
  if (value.DATABASE_REQUIRED && !value.DATABASE_URL) ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'Required when DATABASE_REQUIRED=true' });
});

export type AppConfig = z.infer<typeof schema>;
export function loadConfig(source: Record<string, string | undefined> = process.env): AppConfig {
  const parsed = schema.safeParse(source);
  if (!parsed.success) throw new Error(`Invalid configuration: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  return parsed.data;
}
