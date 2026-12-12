import { NextResponse } from 'next/server';
import { loadConfig } from '../../../../../../../../packages/config/src/index';
import { Pool } from 'pg';
export const dynamic = 'force-dynamic';
export async function GET() {
  const config = loadConfig();
  if (!config.DATABASE_REQUIRED) return NextResponse.json({ status: 'ready', dependencies: { database: 'not-required-in-local-mode' } }, { headers: { 'cache-control': 'no-store' } });
  if (!config.DATABASE_URL) return NextResponse.json({ status: 'not-ready', dependencies: { database: 'unavailable' } }, { status: 503, headers: { 'cache-control': 'no-store' } });
  const pool = new Pool({ connectionString: config.DATABASE_URL, max: 1, connectionTimeoutMillis: 1500 });
  try {
    const schema = await pool.query('SELECT version FROM aos_meta.schema_migration WHERE version = $1', [config.DATABASE_SCHEMA_VERSION]);
    if (schema.rowCount !== 1) return NextResponse.json({ status: 'not-ready', dependencies: { database: 'schema-mismatch' } }, { status: 503, headers: { 'cache-control': 'no-store' } });
    return NextResponse.json({ status: 'ready', dependencies: { database: 'reachable' } }, { headers: { 'cache-control': 'no-store' } });
  }
  catch { return NextResponse.json({ status: 'not-ready', dependencies: { database: 'unavailable' } }, { status: 503, headers: { 'cache-control': 'no-store' } }); }
  finally { await pool.end(); }
}
