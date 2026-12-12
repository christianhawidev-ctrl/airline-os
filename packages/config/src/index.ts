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
  DATABASE_SCHEMA_VERSION: z.string().regex(/^\d+_[a-z0-9_-]+$/).default('0002_identity'),
  CONTACT_ENCRYPTION_KEY: z.string().optional(),
  CONTACT_LOOKUP_KEY: z.string().optional(),
  MFA_LOCAL_KEY: z.string().optional(),
  MFA_LOCAL_KEY_ID: z.string().default('local-dev-v1'),
  IDENTITY_PUBLIC_REGISTRATION_ENABLED: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  IDENTITY_AUTH_ENABLED: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  APP_VERSION: z.string().default('0.1.0'),
}).superRefine((value, ctx) => {
  for (const keyName of ['CONTACT_ENCRYPTION_KEY', 'CONTACT_LOOKUP_KEY', 'MFA_LOCAL_KEY'] as const) {
    const key = value[keyName];
    if (key && (!/^[A-Za-z0-9+/]{43}=$/.test(key) || Buffer.from(key, 'base64').length !== 32)) ctx.addIssue({ code: 'custom', path: [keyName], message: 'Must be a base64-encoded 32-byte key' });
  }
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(value.MFA_LOCAL_KEY_ID)) ctx.addIssue({ code: 'custom', path: ['MFA_LOCAL_KEY_ID'], message: 'Must be a safe key version identifier' });
  if (value.NODE_ENV === 'production' && value.MFA_LOCAL_KEY) ctx.addIssue({ code: 'custom', path: ['MFA_LOCAL_KEY'], message: 'Local MFA key custody is forbidden in production; inject an approved KMS provider' });
  if (value.DATABASE_REQUIRED && !value.DATABASE_URL) ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'Required when DATABASE_REQUIRED=true' });
  if (value.IDENTITY_PUBLIC_REGISTRATION_ENABLED && (!value.DATABASE_URL || !value.DATABASE_REQUIRED || !value.CONTACT_ENCRYPTION_KEY || !value.CONTACT_LOOKUP_KEY)) ctx.addIssue({ code: 'custom', path: ['IDENTITY_PUBLIC_REGISTRATION_ENABLED'], message: 'Public registration requires a required database and both identity keys' });
  if (value.IDENTITY_AUTH_ENABLED && (!value.DATABASE_URL || !value.DATABASE_REQUIRED || !value.CONTACT_ENCRYPTION_KEY || !value.CONTACT_LOOKUP_KEY)) ctx.addIssue({ code: 'custom', path: ['IDENTITY_AUTH_ENABLED'], message: 'Identity authentication requires a required database and both identity keys' });
});

export type AppConfig = z.infer<typeof schema>;
export function loadConfig(source: Record<string, string | undefined> = process.env): AppConfig {
  const parsed = schema.safeParse(source);
  if (!parsed.success) throw new Error(`Invalid configuration: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  return parsed.data;
}
