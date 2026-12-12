import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Pool } from 'pg';
import type { Pool as PgPool } from 'pg';
import { loadConfig } from '../../../../../../../../packages/config/src/index';
import { LocalDeliverySimulator } from '../../../../../../../../packages/identity/src/local-delivery';
import { registerPublicIdentity } from '../../../../../../../../packages/identity/src/service';

export const dynamic = 'force-dynamic';
const bodySchema = z.object({
  realm: z.enum(['applicant', 'customer']),
  email: z.string().min(3).max(320),
  password: z.string().min(15).max(1024),
}).strict();

const globalPool = globalThis as typeof globalThis & { aviationIdentityPool?: PgPool };
function getPool(connectionString: string): PgPool {
  globalPool.aviationIdentityPool ??= new Pool({ connectionString, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 2_000, application_name: 'aviation-os-identity' });
  return globalPool.aviationIdentityPool;
}
function unavailable() {
  return NextResponse.json({ error: 'Registration is temporarily unavailable.' }, { status: 503, headers: { 'cache-control': 'no-store' } });
}

export async function POST(request: Request) {
  let config;
  try { config = loadConfig(); } catch { return unavailable(); }
  if (!config.IDENTITY_PUBLIC_REGISTRATION_ENABLED || !config.DATABASE_REQUIRED || !config.DATABASE_URL) return unavailable();
  // Live delivery adapters are not approved/implemented. Never silently use a simulator in production.
  if (config.NODE_ENV === 'production') return unavailable();
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    return NextResponse.json({ error: 'A JSON request body is required.' }, { status: 415, headers: { 'cache-control': 'no-store' } });
  }
  let raw: string;
  try { raw = await request.text(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: { 'cache-control': 'no-store' } }); }
  if (Buffer.byteLength(raw, 'utf8') > 8_192) return NextResponse.json({ error: 'Request is too large.' }, { status: 413, headers: { 'cache-control': 'no-store' } });
  let parsedJson: unknown;
  try { parsedJson = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: { 'cache-control': 'no-store' } }); }
  const parsed = bodySchema.safeParse(parsedJson);
  if (!parsed.success) return NextResponse.json({ error: 'Registration details are invalid.' }, { status: 400, headers: { 'cache-control': 'no-store' } });

  try {
    const pool = getPool(config.DATABASE_URL);
    const migration = await pool.query('SELECT 1 FROM aos_meta.schema_migration WHERE version=$1', ['0002_identity']);
    if (migration.rowCount !== 1) return unavailable();
    await registerPublicIdentity(pool, parsed.data, new LocalDeliverySimulator());
    return NextResponse.json({ status: 'accepted', message: 'The request was received. Verification delivery is simulated in this local build; no email or SMS is sent.' }, { status: 202, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
  } catch {
    return unavailable();
  }
}
