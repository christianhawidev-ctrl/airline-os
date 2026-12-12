import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Client } from 'pg';
import { loadConfig } from '../packages/config/src/index';
const config = loadConfig();
if (!config.DATABASE_URL) throw new Error('DATABASE_URL is required to run migrations.');
const client = new Client({ connectionString: config.DATABASE_URL, application_name: 'aviation-os-migrator' });
await client.connect();
try {
  const files = (await readdir(resolve('database/core'))).filter((file) => /^\d+_[a-z0-9_-]+\.sql$/.test(file)).sort();
  for (const file of files) {
    const sql = await readFile(resolve('database/core', file), 'utf8');
    const checksum = createHash('sha256').update(sql).digest('hex');
    const version = file.slice(0, -4);
    await client.query('BEGIN');
    try {
      await client.query('CREATE SCHEMA IF NOT EXISTS aos_meta');
      await client.query('CREATE TABLE IF NOT EXISTS aos_meta.schema_migration (version text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
      const existing = await client.query<{ checksum: string }>('SELECT checksum FROM aos_meta.schema_migration WHERE version = $1', [version]);
      if (existing.rowCount) {
        if (existing.rows[0]!.checksum !== checksum) throw new Error(`Applied migration ${version} has changed checksum; restore the original or create a new migration.`);
        await client.query('COMMIT');
        console.log(`already applied ${version}`);
        continue;
      }
      await client.query(sql);
      await client.query('INSERT INTO aos_meta.schema_migration(version, checksum) VALUES ($1, $2)', [version, checksum]);
      await client.query('COMMIT');
      console.log(`applied ${version}`);
    } catch (error) { await client.query('ROLLBACK'); throw error; }
  }
} finally { await client.end(); }
