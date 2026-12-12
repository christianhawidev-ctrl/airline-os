import { Pool } from 'pg';
import { loadConfig } from '../packages/config/src/index';
import { decryptSensitiveText } from '../packages/identity/src/index';

const config = loadConfig();
if (config.NODE_ENV === 'production') throw new Error('The local identity inbox is prohibited in production.');
if (!config.DATABASE_REQUIRED || !config.DATABASE_URL) throw new Error('Configure DATABASE_REQUIRED=true and DATABASE_URL for the local identity inbox.');
const pool = new Pool({ connectionString: config.DATABASE_URL, max: 1, connectionTimeoutMillis: 2_000, application_name: 'aviation-os-local-inbox' });
try {
  const messages = await pool.query<{ id: string; realm: string; state: string; created_at: Date; encrypted_payload: Buffer; encryption_key_version: string }>(
    `SELECT id,realm,state,created_at,encrypted_payload,encryption_key_version
     FROM aos_identity.delivery_outbox ORDER BY created_at DESC LIMIT 10`);
  if (messages.rowCount === 0) console.log('SIMULATED LOCAL INBOX: no verification messages recorded.');
  for (const message of messages.rows) {
    console.log(`SIMULATED LOCAL INBOX · ${message.created_at.toISOString()} · ${message.realm} · ${message.state} · ${message.id}`);
    console.log(decryptSensitiveText(message.encrypted_payload, message.encryption_key_version));
  }
} finally { await pool.end(); }
