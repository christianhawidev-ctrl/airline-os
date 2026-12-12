import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Pool } from 'pg';
import type { Pool as PgPool } from 'pg';
import { loadConfig } from '../../../../../../../../../packages/config/src/index';
import { localMfaKeyProvider } from '../../../../../../../../../packages/identity/src/mfa-key-composition';
import { completeMfaLogin } from '../../../../../../../../../packages/identity/src/mfa-login';

export const dynamic = 'force-dynamic';
const schema = z.object({ realm: z.enum(['applicant','member','customer']), challengeToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/), code: z.string().regex(/^(?:\d{6}|[A-Fa-f0-9]{32})$/) }).strict();
const globalPool = globalThis as typeof globalThis & { aviationIdentityPool?: PgPool };
function getPool(connectionString: string): PgPool {
  globalPool.aviationIdentityPool ??= new Pool({ connectionString, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 2_000, application_name: 'aviation-os-mfa' });
  return globalPool.aviationIdentityPool;
}
const cookieName = (realm: string, kind: 'session' | 'csrf') => `aos_${kind}_${realm}`;
function unavailable() { return NextResponse.json({ error: 'Authentication is temporarily unavailable.' }, { status: 503, headers: { 'cache-control': 'no-store' } }); }
export async function POST(request: Request) {
  let config;
  try { config = loadConfig(); } catch { return unavailable(); }
  if (!config.IDENTITY_AUTH_ENABLED || !config.DATABASE_REQUIRED || !config.DATABASE_URL || config.NODE_ENV === 'production' || !config.MFA_LOCAL_KEY) return unavailable();
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') return NextResponse.json({ error: 'A JSON request body is required.' }, { status: 415, headers: { 'cache-control': 'no-store' } });
  let body: unknown;
  try { const raw = await request.text(); if (Buffer.byteLength(raw, 'utf8') > 4096) return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: { 'cache-control': 'no-store' } }); body = JSON.parse(raw); }
  catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: { 'cache-control': 'no-store' } }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Sign-in could not be completed.' }, { status: 401, headers: { 'cache-control': 'no-store' } });
  try {
    const result = await completeMfaLogin(getPool(config.DATABASE_URL), localMfaKeyProvider(), parsed.data);
    if (!result) return NextResponse.json({ error: 'Sign-in could not be completed.' }, { status: 401, headers: { 'cache-control': 'no-store' } });
    const csrf = randomBytes(32).toString('base64url');
    const response = NextResponse.json({ status: 'authenticated', realm: result.realm, assurance: result.assurance, csrfToken: csrf }, { headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
    const maxAge = Math.max(1, Math.floor((result.idleExpiresAt.getTime() - Date.now()) / 1000));
    response.cookies.set(cookieName(result.realm, 'session'), result.token, { httpOnly: true, secure: false, sameSite: 'lax', path: '/', maxAge });
    response.cookies.set(cookieName(result.realm, 'csrf'), csrf, { httpOnly: false, secure: false, sameSite: 'strict', path: '/', maxAge });
    return response;
  } catch { return unavailable(); }
}
