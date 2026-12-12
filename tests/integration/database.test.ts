import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { Client, Pool } from 'pg';
import { challengeTokenDigest, contactLookupDigest, newChallengeToken } from '../../packages/identity/src/index';
import { authenticateWithPassword, consumeChallenge, registerPublicIdentity, resolveSession, revokeSession, rotateSession, type ChallengeDelivery } from '../../packages/identity/src/service';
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
    const mfa = await client!.query("select to_regclass('aos_identity.mfa_enrollment') as enrollment, to_regclass('aos_identity.factor') as factor");
    expect(mfa.rows[0]!.enrollment).toBe('aos_identity.mfa_enrollment');
    expect(mfa.rows[0]!.factor).toBe('aos_identity.factor');
    const mfaMigration = await client!.query("select version from aos_meta.schema_migration where version='0005_identity_mfa'");
    expect(mfaMigration.rowCount).toBe(1);
    const lifecycleMigration = await client!.query("select version from aos_meta.schema_migration where version='0006_mfa_factor_lifecycle'");
    expect(lifecycleMigration.rowCount).toBe(1);
  });
  it.skipIf(!client)('keeps identical contacts separate across realms and rejects a cross-realm binding', async () => {
    await client!.query('BEGIN');
    try {
      const member = await client!.query<{ id: string }>("insert into aos_identity.principal(realm) values ('member') returning id");
      const customer = await client!.query<{ id: string }>("insert into aos_identity.principal(realm) values ('customer') returning id");
      const digest = 'a'.repeat(64);
      for (const [principal, realm] of [[member.rows[0]!.id, 'member'], [customer.rows[0]!.id, 'customer']] as const) {
        await client!.query('insert into aos_identity.contact(principal_id, realm, kind, encrypted_value, encryption_key_version, lookup_digest) values ($1,$2,$3,$4,$5,$6)', [principal, realm, 'email', Buffer.from('synthetic'), 'test-v1', digest]);
      }
      await expect(client!.query('insert into aos_identity.contact(principal_id, realm, kind, encrypted_value, encryption_key_version, lookup_digest) values ($1,$2,$3,$4,$5,$6)', [member.rows[0]!.id, 'customer', 'email', Buffer.from('synthetic'), 'test-v1', 'b'.repeat(64)])).rejects.toMatchObject({ code: '23503' });
    } finally { await client!.query('ROLLBACK'); }
  });
  it.skipIf(!client)('registers a pending public identity, encrypts contact data, and returns a generic duplicate result', async () => {
    process.env.CONTACT_ENCRYPTION_KEY ??= Buffer.alloc(32, 7).toString('base64');
    process.env.CONTACT_LOOKUP_KEY ??= Buffer.alloc(32, 9).toString('base64');
    const pool = new Pool({ connectionString: url, max: 4 });
    expect(await authenticateWithPassword(pool, { realm: 'admin', email: 'admin@example.test', password: 'a sufficiently long password phrase' })).toBeNull();
    expect(await authenticateWithPassword(pool, { realm: 'system', email: 'system@example.test', password: 'a sufficiently long password phrase' })).toBeNull();
    let deliveredToken = '';
    const delivery: ChallengeDelivery = { deliver: vi.fn(async (message) => { deliveredToken = message.token; }) };
    const email = `p03-${randomUUID()}@example.test`;
    try {
      const first = await registerPublicIdentity(pool, { realm: 'customer', email, password: 'a sufficiently long password phrase' }, delivery);
      const duplicate = await registerPublicIdentity(pool, { realm: 'customer', email: email.toUpperCase(), password: 'a sufficiently long password phrase' }, delivery);
      expect(first).toEqual({ accepted: true });
      expect(duplicate).toEqual(first);
      expect(delivery.deliver).toHaveBeenCalledTimes(1);
      const stored = await pool.query<{ status: string; encrypted_value: Buffer; outbox_state: string; encrypted_payload: Buffer }>(
        `select c.status,c.encrypted_value,o.state as outbox_state,o.encrypted_payload
         from aos_identity.contact c join aos_identity.delivery_outbox o on o.contact_id=c.id and o.realm=c.realm
         where c.lookup_digest=$1 and c.realm='customer'`, [contactLookupDigest(email)]);
      expect(stored.rows[0]!.status).toBe('pending');
      expect(stored.rows[0]!.encrypted_value.toString()).not.toContain(email);
      expect(stored.rows[0]!.outbox_state).toBe('delivered');
      expect(stored.rows[0]!.encrypted_payload.toString()).not.toContain(email);
      expect(await authenticateWithPassword(pool, { realm: 'customer', email, password: 'a sufficiently long password phrase' })).toBeNull();
      expect(await consumeChallenge(pool, { token: deliveredToken, realm: 'customer', purpose: 'verify-contact' })).toBe(true);
      expect(await consumeChallenge(pool, { token: deliveredToken, realm: 'customer', purpose: 'verify-contact' })).toBe(false);
      let session = await authenticateWithPassword(pool, { realm: 'customer', email, password: 'a sufficiently long password phrase' });
      expect(session).toMatchObject({ realm: 'customer', assurance: 'password' });
      const persistedSession = await pool.query('select id from aos_identity.session where token_digest=$1 and audience=$2', [challengeTokenDigest(session!.token), 'customer']);
      expect(persistedSession.rowCount).toBe(1);
      expect((await resolveSession(pool, { token: session!.token, realm: 'customer' }))?.principalId).toBe(session!.principalId);
      expect(await resolveSession(pool, { token: session!.token, realm: 'member' })).toBeNull();
      const rotated = await rotateSession(pool, { token: session!.token, realm: 'customer' });
      expect(rotated).toMatchObject({ principalId: session!.principalId, realm: 'customer' });
      expect(await resolveSession(pool, { token: session!.token, realm: 'customer' })).toBeNull();
      session = rotated;
      expect(await authenticateWithPassword(pool, { realm: 'customer', email, password: 'incorrect but sufficiently long password' })).toBeNull();
      await pool.query("update aos_identity.session set idle_expires_at=clock_timestamp()-interval '1 second' where token_digest=$1", [challengeTokenDigest(session!.token)]);
      expect(await resolveSession(pool, { token: session!.token, realm: 'customer' })).toBeNull();
      await pool.query("update aos_identity.session set idle_expires_at=LEAST(clock_timestamp()+interval '20 minutes',absolute_expires_at) where token_digest=$1", [challengeTokenDigest(session!.token)]);
      expect((await resolveSession(pool, { token: session!.token, realm: 'customer' }))?.principalId).toBe(session!.principalId);
      await pool.query('update aos_identity.principal set security_epoch=security_epoch+1 where id=$1', [session!.principalId]);
      expect(await resolveSession(pool, { token: session!.token, realm: 'customer' })).toBeNull();
      expect(await revokeSession(pool, { token: session!.token, realm: 'customer' })).toBe(true);
      expect(await revokeSession(pool, { token: session!.token, realm: 'customer' })).toBe(false);
      const revoked = await pool.query<{ revoked_at: Date | null }>('select revoked_at from aos_identity.session where token_digest=$1', [challengeTokenDigest(session!.token)]);
      expect(revoked.rows[0]!.revoked_at).not.toBeNull();
    } finally { await pool.end(); }
  });
  it.skipIf(!client)('consumes a matching verification challenge only once under concurrent requests', async () => {
    process.env.CONTACT_ENCRYPTION_KEY ??= Buffer.alloc(32, 7).toString('base64');
    process.env.CONTACT_LOOKUP_KEY ??= Buffer.alloc(32, 9).toString('base64');
    const pool = new Pool({ connectionString: url, max: 4 });
    try {
      const principal = await pool.query<{ id: string }>("insert into aos_identity.principal(realm) values ('customer') returning id");
      const lookupDigest = Buffer.from(newChallengeToken()).toString('hex').slice(0, 64);
      const contact = await pool.query<{ id: string }>("insert into aos_identity.contact(principal_id,realm,kind,encrypted_value,encryption_key_version,lookup_digest) values ($1,'customer','email',$2,'test-v1',$3) returning id", [principal.rows[0]!.id, Buffer.from('synthetic'), lookupDigest]);
      const token = newChallengeToken();
      await pool.query("insert into aos_identity.challenge(principal_id,contact_id,purpose,audience,token_digest,expires_at) values ($1,$2,'verify-contact','customer',$3,clock_timestamp()+interval '10 minutes')", [principal.rows[0]!.id, contact.rows[0]!.id, challengeTokenDigest(token)]);
      const results = await Promise.all([
        consumeChallenge(pool, { token, realm: 'customer', purpose: 'verify-contact' }),
        consumeChallenge(pool, { token, realm: 'customer', purpose: 'verify-contact' }),
      ]);
      expect(results.filter(Boolean)).toHaveLength(1);
      const wrongRealm = await consumeChallenge(pool, { token, realm: 'member', purpose: 'verify-contact' });
      expect(wrongRealm).toBe(false);
    } finally { await pool.end(); }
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
