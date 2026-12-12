import 'server-only';
import type { Pool, PoolClient } from 'pg';
import { challengeTokenDigest, contactLookupDigest, encryptContact, encryptSensitiveText, hashPassword, newChallengeToken, normalizeEmail } from './index';

export type PublicRealm = 'applicant' | 'member' | 'customer';
export interface ChallengeDelivery {
  deliver(input: { realm: PublicRealm; contact: string; purpose: 'verify-contact'; token: string; expiresAt: Date }): Promise<void>;
}
export interface RegistrationInput { realm: PublicRealm; email: string; password: string; }
export interface RegistrationResult { accepted: true; }

const GENERIC_RESULT: RegistrationResult = Object.freeze({ accepted: true });
const CHALLENGE_TTL_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

/**
 * Create a pending public-realm identity and queue a contact proof in one DB transaction.
 * The response is deliberately identical for duplicate addresses. Admin/system identities
 * cannot be created through this public use case. Delivery implementations must be selected
 * by composition, not request input.
 */
export async function registerPublicIdentity(pool: Pool, input: RegistrationInput, delivery: ChallengeDelivery): Promise<RegistrationResult> {
  if (!['applicant', 'member', 'customer'].includes(input.realm)) throw new Error('Public registration is not enabled for this realm.');
  const email = normalizeEmail(input.email);
  const digest = contactLookupDigest(email);
  const token = newChallengeToken();
  const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS);
  const encrypted = encryptContact(email);
  const encryptedPayload = encryptSensitiveText(JSON.stringify({ token, contact: email, realm: input.realm, purpose: 'verify-contact', expiresAt: expiresAt.toISOString() }));
  const client = await pool.connect();
  let outboxId: string | undefined;
  try {
    await client.query('BEGIN');
    // Serialize per realm/address and enforce a bounded attempt window across processes.
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`register:${input.realm}:${digest}`]);
    const rate = await client.query<{ count: string }>(
      `INSERT INTO aos_identity.rate_limit (scope_key, window_started_at, attempt_count)
       VALUES ($1, clock_timestamp(), 1)
       ON CONFLICT (scope_key) DO UPDATE SET
         window_started_at = CASE WHEN aos_identity.rate_limit.window_started_at <= clock_timestamp() - interval '1 hour' THEN clock_timestamp() ELSE aos_identity.rate_limit.window_started_at END,
         attempt_count = CASE WHEN aos_identity.rate_limit.window_started_at <= clock_timestamp() - interval '1 hour' THEN 1 ELSE aos_identity.rate_limit.attempt_count + 1 END
       RETURNING attempt_count AS count`, [`register:${input.realm}:${digest}`]);
    if (Number(rate.rows[0]?.count ?? MAX_ATTEMPTS + 1) > MAX_ATTEMPTS) {
      await client.query('COMMIT');
      return GENERIC_RESULT;
    }
    const existing = await client.query<{ id: string }>(
      'SELECT id FROM aos_identity.contact WHERE realm=$1 AND kind=$2 AND lookup_digest=$3 FOR UPDATE',
      [input.realm, 'email', digest]);
    if (existing.rowCount === 0) {
      const passwordHash = await hashPassword(input.password);
      const principal = await client.query<{ id: string }>(
        'INSERT INTO aos_identity.principal(realm) VALUES ($1) RETURNING id', [input.realm]);
      const principalId = principal.rows[0]!.id;
      await client.query(
        `INSERT INTO aos_identity.credential(principal_id, kind, secret_hash) VALUES ($1, 'password', $2)`,
        [principalId, passwordHash]);
      const contact = await client.query<{ id: string }>(
        `INSERT INTO aos_identity.contact(principal_id, realm, kind, encrypted_value, encryption_key_version, lookup_digest)
         VALUES ($1,$2,'email',$3,$4,$5) RETURNING id`,
        [principalId, input.realm, encrypted.ciphertext, encrypted.keyVersion, digest]);
      await client.query(
        `INSERT INTO aos_identity.challenge(principal_id, contact_id, purpose, audience, token_digest, expires_at)
         VALUES ($1,$2,'verify-contact',$3,$4,$5)`,
        [principalId, contact.rows[0]!.id, input.realm, tokenDigest(token), expiresAt]);
      const outbox = await client.query<{ id: string }>(
        `INSERT INTO aos_identity.delivery_outbox(realm,contact_id,purpose,encrypted_payload,encryption_key_version)
         VALUES ($1,$2,'verify-contact',$3,$4) RETURNING id`,
        [input.realm, contact.rows[0]!.id, encryptedPayload.ciphertext, encryptedPayload.keyVersion]);
      outboxId = outbox.rows[0]!.id;
    }
    await client.query('COMMIT');
  } catch (error) {
    await safeRollback(client);
    throw error;
  } finally { client.release(); }
  if (outboxId) {
    try {
      await delivery.deliver({ realm: input.realm, contact: email, purpose: 'verify-contact', token, expiresAt });
      await pool.query(`UPDATE aos_identity.delivery_outbox SET state='delivered', attempt_count=attempt_count+1, delivered_at=clock_timestamp() WHERE id=$1 AND state='pending'`, [outboxId]);
    } catch {
      // Persist only an opaque outcome; never expose provider errors or tokens to the caller.
      await pool.query(`UPDATE aos_identity.delivery_outbox SET state='failed', attempt_count=attempt_count+1 WHERE id=$1 AND state='pending'`, [outboxId]);
    }
  }
  return GENERIC_RESULT;
}

/** Atomically consume a token exactly once, with audience, purpose and expiry binding. */
export async function consumeChallenge(pool: Pool, input: { token: string; realm: PublicRealm; purpose: 'verify-contact' }): Promise<boolean> {
  const digest = tokenDigest(input.token);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query<{ contact_id: string | null }>(
      `UPDATE aos_identity.challenge SET consumed_at=clock_timestamp()
       WHERE token_digest=$1 AND audience=$2 AND purpose=$3 AND consumed_at IS NULL AND expires_at > clock_timestamp()
       RETURNING contact_id`, [digest, input.realm, input.purpose]);
    if (result.rowCount !== 1 || !result.rows[0]?.contact_id) { await client.query('ROLLBACK'); return false; }
    const contactId = result.rows[0].contact_id;
    const contact = await client.query<{ principal_id: string }>(`UPDATE aos_identity.contact SET status='verified', verified_at=clock_timestamp() WHERE id=$1 AND realm=$2 AND status='pending' RETURNING principal_id`, [contactId, input.realm]);
    if (contact.rowCount !== 1) { await client.query('ROLLBACK'); return false; }
    await client.query(`UPDATE aos_identity.principal SET status='active', updated_at=clock_timestamp() WHERE id=$1 AND status='pending'`, [contact.rows[0]!.principal_id]);
    await client.query('COMMIT');
    return true;
  } catch (error) { await safeRollback(client); throw error; }
  finally { client.release(); }
}

async function safeRollback(client: PoolClient): Promise<void> { try { await client.query('ROLLBACK'); } catch { /* Preserve original transaction error. */ } }
function tokenDigest(token: string): string { return challengeTokenDigest(token); }
