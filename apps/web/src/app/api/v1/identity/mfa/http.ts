import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { Pool } from 'pg';
import type { Pool as PgPool } from 'pg';
import { loadConfig } from '../../../../../../../../packages/config/src/index';

const globalPool = globalThis as typeof globalThis & { aviationIdentityPool?: PgPool };
export function localIdentityContext(request: Request): { pool: PgPool; sessionToken: string; realm: 'applicant'|'member'|'customer' } | null {
  const config = loadConfig();
  if (!config.IDENTITY_AUTH_ENABLED || !config.DATABASE_REQUIRED || !config.DATABASE_URL || config.NODE_ENV === 'production' || !config.MFA_LOCAL_KEY) return null;
  const cookieHeader = request.headers.get('cookie') ?? '';
  for (const realm of ['applicant','member','customer'] as const) {
    const sessionToken = cookieHeader.match(new RegExp(`(?:^|;\\s*)aos_session_${realm}=([^;]+)`))?.[1];
    if (sessionToken) {
      const csrfCookie = cookieHeader.match(new RegExp(`(?:^|;\\s*)aos_csrf_${realm}=([^;]+)`))?.[1];
      const csrfHeader = request.headers.get('x-csrf-token');
      const origin = request.headers.get('origin');
      const expectedOrigin = new URL(request.url).origin;
      if (request.method !== 'GET') {
        if (!csrfCookie || !csrfHeader || !origin || origin !== expectedOrigin) return null;
        const left = Buffer.from(decodeURIComponent(csrfCookie)); const right = Buffer.from(csrfHeader);
        if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
      }
      globalPool.aviationIdentityPool ??= new Pool({ connectionString: config.DATABASE_URL, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 2_000, application_name: 'aviation-os-mfa' });
      return { pool: globalPool.aviationIdentityPool, sessionToken: decodeURIComponent(sessionToken), realm };
    }
  }
  return null;
}
