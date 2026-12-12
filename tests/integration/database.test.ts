import { afterAll, describe, expect, it } from 'vitest';
import { Client } from 'pg';
const url = process.env.DATABASE_URL;
const client = url ? new Client({ connectionString: url, application_name: 'aviation-os-test' }) : undefined;
if (client) await client.connect();
afterAll(async () => { await client?.end(); });
describe('local PostgreSQL integration', () => {
  it.skipIf(!client)('connects to the explicitly configured local test database', async () => {
    const result = await client!.query<{ version: string }>('select current_setting(\'server_version\') as version');
    expect(Number(result.rows[0]!.version.split('.')[0])).toBeGreaterThanOrEqual(14);
  });
});
