import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Client } from 'pg';
import { loadConfig } from '../packages/config/src/index';

const config = loadConfig();
if (!config.DATABASE_URL) throw new Error('DATABASE_URL is required to run migrations.');
const action = process.argv[2] ?? 'up';
const requestedVersion = process.argv[3];
if (action !== 'up' && action !== 'up-to' && action !== 'down') throw new Error('Usage: npm run db:migrate [-- up | up-to <version>] | npm run db:rollback:local -- down <version>');
if (action === 'up-to' && (!requestedVersion || !/^\d+_[a-z0-9_-]+$/.test(requestedVersion))) throw new Error('Provide an exact migration version for up-to.');
if (action === 'down') {
  if (process.env.ALLOW_MIGRATION_ROLLBACK !== 'true') throw new Error('Rollback refused: set ALLOW_MIGRATION_ROLLBACK=true only for an intentional local rollback.');
  const host = new URL(config.DATABASE_URL).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) throw new Error('Rollback refused: target must be a loopback local database.');
  if (!requestedVersion || !/^\d+_[a-z0-9_-]+$/.test(requestedVersion)) throw new Error('Provide an exact migration version, e.g. 0001_foundation.');
}

const client = new Client({ connectionString: config.DATABASE_URL, application_name: 'aviation-os-migrator' });
await client.connect();
try {
  const files = (await readdir(resolve('database/core'))).filter((file) => /^\d+_[a-z0-9_-]+\.sql$/.test(file)).sort();
  if (action === 'up' || action === 'up-to') {
    if (action === 'up-to' && !files.includes(`${requestedVersion}.sql`)) throw new Error(`Unknown migration target: ${requestedVersion}`);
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
          if (action === 'up-to' && version === requestedVersion) break;
          continue;
        }
        await client.query(sql);
        await client.query('INSERT INTO aos_meta.schema_migration(version, checksum) VALUES ($1, $2)', [version, checksum]);
        await client.query('COMMIT');
        console.log(`applied ${version}`);
        if (action === 'up-to' && version === requestedVersion) break;
      } catch (error) { await client.query('ROLLBACK'); throw error; }
    }
  } else {
    const file = `${requestedVersion}.sql`;
    if (!files.includes(file)) throw new Error(`Unknown migration: ${requestedVersion}`);
    const downSql = await readFile(resolve('database/core', `${requestedVersion}.down.sql`), 'utf8');
    await client.query('BEGIN');
    try {
      const latest = await client.query<{ version: string; checksum: string }>('SELECT version, checksum FROM aos_meta.schema_migration ORDER BY applied_at DESC, version DESC LIMIT 1 FOR UPDATE');
      if (!latest.rowCount || latest.rows[0]!.version !== requestedVersion) throw new Error('Only the most recently applied migration may be reversed.');
      const upSql = await readFile(resolve('database/core', file), 'utf8');
      const expected = createHash('sha256').update(upSql).digest('hex');
      if (latest.rows[0]!.checksum !== expected) throw new Error(`Checksum mismatch for ${requestedVersion}; rollback refused.`);
      await client.query(downSql);
      await client.query('DELETE FROM aos_meta.schema_migration WHERE version = $1', [requestedVersion]);
      await client.query('COMMIT');
      console.log(`reversed ${requestedVersion}`);
    } catch (error) { await client.query('ROLLBACK'); throw error; }
  }
} finally { await client.end(); }
