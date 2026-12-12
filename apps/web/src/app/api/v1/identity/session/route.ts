import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Pool } from 'pg';
import type { Pool as PgPool } from 'pg';
import { loadConfig } from '../../../../../../../../packages/config/src/index';
import { resolveSession } from '../../../../../../../../packages/identity/src/service';

export const dynamic = 'force-dynamic';
const realmSchema = z.enum(['applicant', 'member', 'customer']);
const globalPool = globalThis as typeof globalThis & { aviationIdentityPool?: PgPool };
function getPool(connectionString: string): PgPool {
  globalPool.aviationIdentityPool ??= new Pool({ connectionString, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 2_000, application_name: 'aviation-os-identity' });
  return globalPool.aviationIdentityPool;
}
function cookie(header: string | null, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key !== name || value.length === 0) continue;
    try { return decodeURIComponent(value.join('=')); } catch { return undefined; }
  }
  return undefined;
}
function unavailable() { return NextResponse.json({ error: 'Authentication is temporarily unavailable.' }, { status: 503, headers: { 'cache-control': 'no-store' } }); }
function anonymous() { return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: { 'cache-control': 'no-store' } }); }

export async function GET(request: Request) {
  let config;
  try { config = loadConfig(); } catch { return unavailable(); }
  if (!config.IDENTITY_AUTH_ENABLED || !config.DATABASE_REQUIRED || !config.DATABASE_URL || config.NODE_ENV === 'production') return unavailable();
  const realm = realmSchema.safeParse(new URL(request.url).searchParams.get('realm'));
  if (!realm.success) return NextResponse.json({ error: 'A supported audience is required.' }, { status: 400, headers: { 'cache-control': 'no-store' } });
  const token = cookie(request.headers.get('cookie'), `aos_session_${realm.data}`);
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return anonymous();
  try {
    const pool = getPool(config.DATABASE_URL);
    const migration = await pool.query('SELECT 1 FROM aos_meta.schema_migration WHERE version=$1', ['0002_identity']);
    if (migration.rowCount !== 1) return unavailable();
    const session = await resolveSession(pool, { token, realm: realm.data });
    if (!session) return anonymous();
    return NextResponse.json({
      status: 'authenticated', realm: session.realm, assurance: session.assurance,
      authenticatedAt: session.authenticatedAt.toISOString(), idleExpiresAt: session.idleExpiresAt.toISOString(), absoluteExpiresAt: session.absoluteExpiresAt.toISOString(),
    }, { headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
  } catch { return unavailable(); }
}
