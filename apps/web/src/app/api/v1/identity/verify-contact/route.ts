import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Pool } from 'pg';
import type { Pool as PgPool } from 'pg';
import { loadConfig } from '../../../../../../../../packages/config/src/index';
import { consumeChallenge } from '../../../../../../../../packages/identity/src/service';

export const dynamic = 'force-dynamic';
const bodySchema = z.object({ realm: z.enum(['applicant', 'customer']), token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict();
const globalPool = globalThis as typeof globalThis & { aviationIdentityPool?: PgPool };
function getPool(connectionString: string): PgPool {
  globalPool.aviationIdentityPool ??= new Pool({ connectionString, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 2_000, application_name: 'aviation-os-identity' });
  return globalPool.aviationIdentityPool;
}
function unavailable() {
  return NextResponse.json({ error: 'Verification is temporarily unavailable.' }, { status: 503, headers: { 'cache-control': 'no-store' } });
}
export async function POST(request: Request) {
  let config;
  try { config = loadConfig(); } catch { return unavailable(); }
  if (!config.IDENTITY_PUBLIC_REGISTRATION_ENABLED || !config.DATABASE_REQUIRED || !config.DATABASE_URL || config.NODE_ENV === 'production') return unavailable();
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    return NextResponse.json({ error: 'A JSON request body is required.' }, { status: 415, headers: { 'cache-control': 'no-store' } });
  }
  let raw: string;
  try { raw = await request.text(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: { 'cache-control': 'no-store' } }); }
  if (Buffer.byteLength(raw, 'utf8') > 2_048) return NextResponse.json({ error: 'Request is too large.' }, { status: 413, headers: { 'cache-control': 'no-store' } });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: { 'cache-control': 'no-store' } }); }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Verification details are invalid.' }, { status: 400, headers: { 'cache-control': 'no-store' } });
  try {
    const pool = getPool(config.DATABASE_URL);
    const schema = await pool.query('SELECT 1 FROM aos_meta.schema_migration WHERE version=$1', ['0002_identity']);
    if (schema.rowCount !== 1) return unavailable();
    await consumeChallenge(pool, { ...parsed.data, purpose: 'verify-contact' });
    // Same response for valid, expired, replayed, unknown and cross-realm tokens.
    return NextResponse.json({ status: 'accepted', message: 'The verification request was processed if its challenge was valid.' }, { headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
  } catch { return unavailable(); }
}
