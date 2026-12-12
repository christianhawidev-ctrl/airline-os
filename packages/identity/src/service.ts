import 'server-only';
import type { Pool, PoolClient } from 'pg';
import { issueMfaLoginChallenge } from './mfa-login';
import { challengeTokenDigest, contactLookupDigest, encryptContact, encryptSensitiveText, hashPassword, newChallengeToken, normalizeEmail, verifyPassword } from './index';

export type PublicRealm = 'applicant' | 'member' | 'customer';
export interface ChallengeDelivery {
  deliver(input: { realm: PublicRealm; contact: string; purpose: 'verify-contact'; token: string; expiresAt: Date }): Promise<void>;
}
export interface RegistrationInput { realm: PublicRealm; email: string; password: string; }
export type IdentityRealm = PublicRealm | 'admin' | 'system';
export interface LoginInput { realm: IdentityRealm; email: string; password: string; }
export interface AuthenticatedSession { principalId: string; realm: IdentityRealm; token: string; idleExpiresAt: Date; absoluteExpiresAt: Date; assurance: 'password' | 'mfa'; }
export interface MfaLoginChallenge { challengeToken: string; realm: PublicRealm; expiresAt: Date; }
export interface ResolvedSession { principalId: string; realm: IdentityRealm; assurance: 'password' | 'mfa' | 'phishing-resistant'; authenticatedAt: Date; idleExpiresAt: Date; absoluteExpiresAt: Date; }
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

const DUMMY_PASSWORD_HASH = '$argon2id$v=19$m=19456,t=2,p=1$7BQHH6yuuI5iWFW/nZYF4g$rUEbO/uwXqLantC1O746ndPARqAfE96Fp7PhZTjXaNo';
const SESSION_IDLE_MS = 30 * 60 * 1000;
const SESSION_ABSOLUTE_MS = 12 * 60 * 60 * 1000;

/** Password login returns null for unknown, unverified, suspended, locked and invalid accounts. */
export function authenticateWithPassword(pool: Pool, input: LoginInput): Promise<AuthenticatedSession | null>;
export function authenticateWithPassword(pool: Pool, input: LoginInput, options: { allowMfaChallenge: true }): Promise<AuthenticatedSession | MfaLoginChallenge | null>;
export async function authenticateWithPassword(pool: Pool, input: LoginInput, options?: { allowMfaChallenge: true }): Promise<AuthenticatedSession | MfaLoginChallenge | null> {
  // This password-only path cannot issue ADMIN, SYSTEM, or non-human sessions. Those realms
  // require independently provisioned credentials and stronger verified assurance ceremonies.
  if (!['applicant', 'member', 'customer'].includes(input.realm)) return null;
  const email = normalizeEmail(input.email);
  const digest = contactLookupDigest(email);
  const client = await pool.connect();
  let locked = false;
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`login:${input.realm}:${digest}`]);
    const rate = await client.query<{ count: number }>(
      `INSERT INTO aos_identity.rate_limit(scope_key,window_started_at,attempt_count) VALUES ($1,clock_timestamp(),1)
       ON CONFLICT(scope_key) DO UPDATE SET
         window_started_at=CASE WHEN aos_identity.rate_limit.window_started_at <= clock_timestamp()-interval '1 hour' THEN clock_timestamp() ELSE aos_identity.rate_limit.window_started_at END,
         attempt_count=CASE WHEN aos_identity.rate_limit.window_started_at <= clock_timestamp()-interval '1 hour' THEN 1 ELSE aos_identity.rate_limit.attempt_count+1 END
       RETURNING attempt_count AS count`, [`login:${input.realm}:${digest}`]);
    locked = Number(rate.rows[0]?.count ?? MAX_ATTEMPTS + 1) > MAX_ATTEMPTS;
    await client.query('COMMIT');
  } catch (error) { await safeRollback(client); throw error; }
  finally { client.release(); }
  if (locked) return null;

  const candidate = await pool.query<{ principal_id: string; security_epoch: string; secret_hash: string }>(
    `SELECT p.id AS principal_id,p.security_epoch,c.secret_hash
     FROM aos_identity.principal p
     JOIN aos_identity.contact a ON a.principal_id=p.id AND a.realm=p.realm AND a.kind='email' AND a.status='verified'
     JOIN aos_identity.credential c ON c.principal_id=p.id AND c.kind='password' AND c.revoked_at IS NULL
     WHERE p.realm=$1 AND p.status='active' AND a.lookup_digest=$2 LIMIT 1`, [input.realm, digest]);
  const encodedHash = candidate.rows[0]?.secret_hash ?? DUMMY_PASSWORD_HASH;
  if (!await verifyPassword(encodedHash, input.password) || candidate.rowCount !== 1) return null;
  // Never silently downgrade an enrolled account to password-only authentication.
  const enrolledFactor = await pool.query(`SELECT 1 FROM aos_identity.factor WHERE principal_id=$1 AND factor_type='totp' AND verified_at IS NOT NULL AND revoked_at IS NULL LIMIT 1`, [candidate.rows[0]!.principal_id]);
  if (enrolledFactor.rowCount) return options ? issueMfaLoginChallenge(pool, candidate.rows[0]!.principal_id, input.realm as PublicRealm) : null;

  const token = newChallengeToken();
  const now = new Date();
  const idleExpiresAt = new Date(now.getTime() + SESSION_IDLE_MS);
  const absoluteExpiresAt = new Date(now.getTime() + SESSION_ABSOLUTE_MS);
  const sessionClient = await pool.connect();
  try {
    await sessionClient.query('BEGIN');
    const current = await sessionClient.query<{ security_epoch: string }>(
      `SELECT security_epoch FROM aos_identity.principal WHERE id=$1 AND realm=$2 AND status='active' FOR UPDATE`,
      [candidate.rows[0]!.principal_id, input.realm]);
    if (current.rowCount !== 1 || current.rows[0]!.security_epoch !== candidate.rows[0]!.security_epoch) {
      await sessionClient.query('ROLLBACK');
      return null;
    }
    // Enrollment locks this same principal row, closing the race where MFA becomes active
    // after the earlier password check but before a password-only session is committed.
    const currentFactor = await sessionClient.query(`SELECT 1 FROM aos_identity.factor WHERE principal_id=$1 AND factor_type='totp' AND verified_at IS NOT NULL AND revoked_at IS NULL LIMIT 1`, [candidate.rows[0]!.principal_id]);
    if (currentFactor.rowCount) { await sessionClient.query('ROLLBACK'); return null; }
    await sessionClient.query(
      `INSERT INTO aos_identity.session(principal_id,token_digest,audience,principal_epoch,assurance,authenticated_at,idle_expires_at,absolute_expires_at)
       VALUES ($1,$2,$3,$4,'password',$5,$6,$7)`,
      [candidate.rows[0]!.principal_id, challengeTokenDigest(token), input.realm, current.rows[0]!.security_epoch, now, idleExpiresAt, absoluteExpiresAt]);
    await sessionClient.query('COMMIT');
    return { principalId: candidate.rows[0]!.principal_id, realm: input.realm, token, idleExpiresAt, absoluteExpiresAt, assurance: 'password' };
  } catch (error) { await safeRollback(sessionClient); throw error; }
  finally { sessionClient.release(); }
}

/** Atomically consume a token exactly once, with audience, purpose and expiry binding. */
/** Validate server-side account state and both expiry bounds, then extend idle expiry atomically. */
export async function resolveSession(pool: Pool, input: { token: string; realm: IdentityRealm }): Promise<ResolvedSession | null> {
  const digest = challengeTokenDigest(input.token);
  const result = await pool.query<ResolvedSession>(
    `UPDATE aos_identity.session s SET idle_expires_at=LEAST(clock_timestamp()+interval '30 minutes',s.absolute_expires_at)
     FROM aos_identity.principal p
     WHERE s.principal_id=p.id AND s.audience=p.realm AND s.principal_epoch=p.security_epoch
       AND p.status='active' AND s.token_digest=$1 AND s.audience=$2 AND s.revoked_at IS NULL
       AND s.idle_expires_at>clock_timestamp() AND s.absolute_expires_at>clock_timestamp()
     RETURNING s.principal_id AS "principalId",s.audience AS realm,s.assurance,
       s.authenticated_at AS "authenticatedAt",s.idle_expires_at AS "idleExpiresAt",s.absolute_expires_at AS "absoluteExpiresAt"`,
    [digest, input.realm]);
  return result.rows[0] ?? null;
}

/** Rotate a live session token atomically without extending its absolute lifetime. */
export async function rotateSession(pool: Pool, input: { token: string; realm: IdentityRealm }): Promise<AuthenticatedSession | null> {
  const oldDigest = challengeTokenDigest(input.token);
  const token = newChallengeToken();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query<{ principal_id: string; security_epoch: string; assurance: AuthenticatedSession['assurance']; authenticated_at: Date; absolute_expires_at: Date }>(
      `SELECT s.principal_id,s.principal_epoch AS security_epoch,s.assurance,s.authenticated_at,s.absolute_expires_at
       FROM aos_identity.session s JOIN aos_identity.principal p ON p.id=s.principal_id AND p.realm=s.audience
       WHERE s.token_digest=$1 AND s.audience=$2 AND s.revoked_at IS NULL
         AND s.principal_epoch=p.security_epoch AND p.status='active'
         AND s.idle_expires_at>clock_timestamp() AND s.absolute_expires_at>clock_timestamp()
       FOR UPDATE OF s,p`, [oldDigest, input.realm]);
    if (current.rowCount !== 1) { await client.query('ROLLBACK'); return null; }
    const row = current.rows[0]!;
    const now = new Date();
    const idleExpiresAt = new Date(Math.min(now.getTime() + SESSION_IDLE_MS, row.absolute_expires_at.getTime()));
    const revoked = await client.query(`UPDATE aos_identity.session SET revoked_at=clock_timestamp() WHERE token_digest=$1 AND revoked_at IS NULL RETURNING id`, [oldDigest]);
    if (revoked.rowCount !== 1) { await client.query('ROLLBACK'); return null; }
    await client.query(
      `INSERT INTO aos_identity.session(principal_id,token_digest,audience,principal_epoch,assurance,authenticated_at,idle_expires_at,absolute_expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [row.principal_id, challengeTokenDigest(token), input.realm, row.security_epoch, row.assurance, row.authenticated_at, idleExpiresAt, row.absolute_expires_at]);
    await client.query('COMMIT');
    return { principalId: row.principal_id, realm: input.realm, token, idleExpiresAt, absoluteExpiresAt: row.absolute_expires_at, assurance: row.assurance };
  } catch (error) { await safeRollback(client); throw error; }
  finally { client.release(); }
}

export async function revokeSession(pool: Pool, input: { token: string; realm: IdentityRealm }): Promise<boolean> {
  const digest = challengeTokenDigest(input.token);
  const result = await pool.query(
    `UPDATE aos_identity.session SET revoked_at=clock_timestamp()
     WHERE token_digest=$1 AND audience=$2 AND revoked_at IS NULL RETURNING id`, [digest, input.realm]);
  return result.rowCount === 1;
}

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
