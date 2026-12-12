import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Pool } from 'pg';
import type { Pool as PgPool } from 'pg';
import { loadConfig } from '../../../../../../../../packages/config/src/index';
import { authenticateWithPassword } from '../../../../../../../../packages/identity/src/service';

export const dynamic = 'force-dynamic';
const schema = z.object({ realm: z.enum(['applicant', 'member', 'customer']), email: z.string().min(3).max(320), password: z.string().min(1).max(1024) }).strict();
const globalPool = globalThis as typeof globalThis & { aviationIdentityPool?: PgPool };
function getPool(connectionString: string): PgPool {
  globalPool.aviationIdentityPool ??= new Pool({ connectionString, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 2_000, application_name: 'aviation-os-identity' });
  return globalPool.aviationIdentityPool;
}
const cookieName = (realm: string, kind: 'session' | 'csrf', production: boolean) => `${production ? '__Host-' : ''}aos_${kind}_${realm}`;
function unavailable() { return NextResponse.json({ error: 'Authentication is temporarily unavailable.' }, { status: 503, headers: { 'cache-control': 'no-store' } }); }

export async function POST(request: Request) {
  let config;
  try { config = loadConfig(); } catch { return unavailable(); }
  if (!config.IDENTITY_AUTH_ENABLED || !config.DATABASE_REQUIRED || !config.DATABASE_URL || config.NODE_ENV === 'production') return unavailable();
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') return NextResponse.json({ error: 'A JSON request body is required.' }, { status: 415, headers: { 'cache-control': 'no-store' } });
  let raw: string;
  try { raw = await request.text(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: { 'cache-control': 'no-store' } }); }
  if (Buffer.byteLength(raw, 'utf8') > 8_192) return NextResponse.json({ error: 'Request is too large.' }, { status: 413, headers: { 'cache-control': 'no-store' } });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: { 'cache-control': 'no-store' } }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Sign-in details are invalid.' }, { status: 400, headers: { 'cache-control': 'no-store' } });
  try {
    const pool = getPool(config.DATABASE_URL);
    const migration = await pool.query('SELECT 1 FROM aos_meta.schema_migration WHERE version=$1', ['0002_identity']);
    if (migration.rowCount !== 1) return unavailable();
    const authentication = await authenticateWithPassword(pool, parsed.data, { allowMfaChallenge: true });
    if (!authentication) return NextResponse.json({ error: 'Sign-in could not be completed.' }, { status: 401, headers: { 'cache-control': 'no-store' } });
    if ('challengeToken' in authentication) {
      return NextResponse.json({ status: 'mfa-required', realm: authentication.realm, challengeToken: authentication.challengeToken, expiresAt: authentication.expiresAt.toISOString() }, { status: 202, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
    }
    const session = authentication;
    const csrf = randomBytes(32).toString('base64url');
    const response = NextResponse.json({ status: 'authenticated', realm: session.realm, csrfToken: csrf }, { headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
    const maxAge = Math.max(1, Math.floor((session.idleExpiresAt.getTime() - Date.now()) / 1000));
    response.cookies.set(cookieName(session.realm, 'session', false), session.token, { httpOnly: true, secure: false, sameSite: 'lax', path: '/', maxAge });
    response.cookies.set(cookieName(session.realm, 'csrf', false), csrf, { httpOnly: false, secure: false, sameSite: 'strict', path: '/', maxAge });
    return response;
  } catch { return unavailable(); }
}
