import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Pool } from 'pg';
import type { Pool as PgPool } from 'pg';
import { loadConfig } from '../../../../../../../../packages/config/src/index';
import { revokeSession } from '../../../../../../../../packages/identity/src/service';

export const dynamic = 'force-dynamic';
const schema = z.object({ realm: z.enum(['applicant', 'member', 'customer']) }).strict();
const globalPool = globalThis as typeof globalThis & { aviationIdentityPool?: PgPool };
function getPool(connectionString: string): PgPool {
  globalPool.aviationIdentityPool ??= new Pool({ connectionString, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 2_000, application_name: 'aviation-os-identity' });
  return globalPool.aviationIdentityPool;
}
const cookieName = (realm: string, kind: 'session' | 'csrf') => `aos_${kind}_${realm}`;
function cookie(header: string | null, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key !== name || value.length === 0) continue;
    try { return decodeURIComponent(value.join('=')); } catch { return undefined; }
  }
  return undefined;
}
function equalToken(left: string, right: string): boolean {
  const a = Buffer.from(left); const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
function clearCookies(response: NextResponse, realm: string) {
  for (const kind of ['session', 'csrf'] as const) response.cookies.set(cookieName(realm, kind), '', { httpOnly: kind === 'session', secure: false, sameSite: kind === 'csrf' ? 'strict' : 'lax', path: '/', maxAge: 0 });
  return response;
}
function unavailable(realm?: string) {
  const response = NextResponse.json({ error: 'Authentication is temporarily unavailable.' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  return realm ? clearCookies(response, realm) : response;
}

export async function POST(request: Request) {
  let config;
  try { config = loadConfig(); } catch { return unavailable(); }
  if (!config.IDENTITY_AUTH_ENABLED || !config.DATABASE_REQUIRED || !config.DATABASE_URL || config.NODE_ENV === 'production') return unavailable();
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) return NextResponse.json({ error: 'Request origin could not be verified.' }, { status: 403, headers: { 'cache-control': 'no-store' } });
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') return NextResponse.json({ error: 'A JSON request body is required.' }, { status: 415, headers: { 'cache-control': 'no-store' } });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: { 'cache-control': 'no-store' } }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Logout details are invalid.' }, { status: 400, headers: { 'cache-control': 'no-store' } });
  const realm = parsed.data.realm;
  const csrfCookie = cookie(request.headers.get('cookie'), cookieName(realm, 'csrf'));
  const csrfHeader = request.headers.get('x-csrf-token');
  if (!csrfCookie || !csrfHeader || !equalToken(csrfCookie, csrfHeader)) return NextResponse.json({ error: 'Request origin could not be verified.' }, { status: 403, headers: { 'cache-control': 'no-store' } });
  const sessionToken = cookie(request.headers.get('cookie'), cookieName(realm, 'session'));
  try {
    if (sessionToken && /^[A-Za-z0-9_-]{43}$/.test(sessionToken)) await revokeSession(getPool(config.DATABASE_URL), { token: sessionToken, realm });
    return clearCookies(new NextResponse(null, { status: 204, headers: { 'cache-control': 'no-store' } }), realm);
  } catch { return unavailable(realm); }
}
