import { NextResponse } from 'next/server';
import { Pool } from 'pg';
import type { Pool as PgPool } from 'pg';
import { loadConfig } from '../../../../../../../../../../packages/config/src/index';
import { authorizeResource, type Portal } from '../../../../../../../../../../packages/identity/src/authorization';

export const dynamic = 'force-dynamic';
const portals = new Set<Portal>(['system', 'admin', 'firm', 'worker', 'customer']);
const permissionByPortal: Record<Portal, string> = {
  system: 'system.resource.read', admin: 'admin.resource.read', firm: 'firm.resource.read',
  worker: 'worker.resource.read', customer: 'customer.resource.read',
};
const realmByPortal: Record<Portal, string> = { system: 'system', admin: 'admin', firm: 'member', worker: 'member', customer: 'customer' };
const globalPool = globalThis as typeof globalThis & { aviationIdentityPool?: PgPool };
function getPool(connectionString: string): PgPool {
  globalPool.aviationIdentityPool ??= new Pool({ connectionString, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 2_000, application_name: 'aviation-os-authz' });
  return globalPool.aviationIdentityPool;
}
function readCookie(header: string | null, name: string): string | null {
  for (const item of (header ?? '').split(';')) {
    const [key, ...parts] = item.trim().split('=');
    if (key === name && parts.length) { try { return decodeURIComponent(parts.join('=')); } catch { return null; } }
  }
  return null;
}
const unavailable = () => NextResponse.json({ error: 'Authorization service unavailable.' }, { status: 503, headers: { 'cache-control': 'no-store' } });

export async function GET(request: Request, context: { params: Promise<{ portal: string; resourceId: string }> }) {
  const { portal: rawPortal, resourceId } = await context.params;
  if (!portals.has(rawPortal as Portal)) return NextResponse.json({ error: 'Not found.' }, { status: 404, headers: { 'cache-control': 'no-store' } });
  const portal = rawPortal as Portal;
  let config;
  try { config = loadConfig(); } catch { return unavailable(); }
  if (!config.IDENTITY_AUTH_ENABLED || !config.DATABASE_REQUIRED || !config.DATABASE_URL || config.NODE_ENV === 'production') return unavailable();
  try {
    const pool = getPool(config.DATABASE_URL);
    const migrated = await pool.query('SELECT 1 FROM aos_meta.schema_migration WHERE version=$1', ['0003_authorization']);
    if (migrated.rowCount !== 1) return unavailable();
    const token = readCookie(request.headers.get('cookie'), `aos_session_${realmByPortal[portal]}`);
    if (!token) return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: { 'cache-control': 'no-store' } });
    const decision = await authorizeResource(pool, { token, portal, resourceId, permission: permissionByPortal[portal] });
    if (!decision.allowed) {
      const status = decision.reason === 'no_valid_session' ? 401 : decision.reason === 'resource_not_found' ? 404 : 403;
      return NextResponse.json({ error: status === 401 ? 'Authentication required.' : status === 404 ? 'Not found.' : 'Forbidden.' }, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
    }
    return NextResponse.json({ resourceId, portal, authorized: true }, { headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
  } catch { return unavailable(); }
}
