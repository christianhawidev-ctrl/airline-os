import 'server-only';
import { Pool, type PoolConfig } from 'pg';
export function createPool(connectionString: string, options: Omit<PoolConfig, 'connectionString'> = {}) {
  return new Pool({ connectionString, max: 10, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 3_000, ...options, application_name: 'aviation-os' });
}
