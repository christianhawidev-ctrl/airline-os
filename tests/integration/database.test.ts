import { execFileSync } from 'node:child_process';
import { afterAll, describe, expect, it } from 'vitest';
import { Client } from 'pg';
const url = process.env.DATABASE_URL;
const client = url ? new Client({ connectionString: url, application_name: 'aviation-os-test' }) : undefined;
if (client) await client.connect();
afterAll(async () => { await client?.end(); });
describe('local PostgreSQL integration', () => {
  it.skipIf(!client)('runs against PostgreSQL 14 or newer', async () => {
    const result = await client!.query<{ version: string }>("select current_setting('server_version') as version");
    expect(Number(result.rows[0]!.version.split('.')[0])).toBeGreaterThanOrEqual(14);
  });
  it.skipIf(!client)('has the applied P01 migration ledger and evidence table', async () => {
    const result = await client!.query<{ version: string; checksum: string }>("select version, checksum from aos_meta.schema_migration where version = '0001_foundation'");
    expect(result.rowCount).toBe(1);
    expect(result.rows[0]!.checksum).toMatch(/^[a-f0-9]{64}$/);
    const table = await client!.query("select to_regclass('aos_evidence.audit_event') as name");
    expect(table.rows[0]!.name).toBe('aos_evidence.audit_event');
    const identity = await client!.query<{ version: string }>("select version from aos_meta.schema_migration where version = '0002_identity'");
    expect(identity.rowCount).toBe(1);
    const principal = await client!.query("select to_regclass('aos_identity.principal') as name");
    expect(principal.rows[0]!.name).toBe('aos_identity.principal');
  });
  it.skipIf(!client)('refuses an applied migration whose recorded checksum has drifted', async () => {
    const original = await client!.query<{ checksum: string }>("select checksum from aos_meta.schema_migration where version = '0001_foundation'");
    expect(original.rowCount).toBe(1);
    await client!.query("update aos_meta.schema_migration set checksum = $1 where version = '0001_foundation'", ['0'.repeat(64)]);
    try {
      let failure = '';
      try { execFileSync(process.execPath, ['--import', 'tsx', 'scripts/migrate.ts', 'up'], { encoding: 'utf8', env: process.env, stdio: ['ignore', 'pipe', 'pipe'] }); }
      catch (error) { failure = String((error as { stderr?: string }).stderr ?? error); }
      expect(failure).toContain('has changed checksum');
    } finally {
      await client!.query("update aos_meta.schema_migration set checksum = $1 where version = '0001_foundation'", [original.rows[0]!.checksum]);
    }
  });
});
