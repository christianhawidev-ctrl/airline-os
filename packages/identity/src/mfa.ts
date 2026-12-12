import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { challengeTokenDigest, newTotpSecret, verifyPassword, verifyTotp } from './index';
import { decryptMfaSecret, encryptMfaSecret, type MfaKeyProvider } from './mfa-crypto';

export type MfaRealm = 'applicant' | 'member' | 'customer';
const ENROLLMENT_TTL_MS = 10 * 60 * 1000;
export function generateRecoveryCodes(): string[] { return Array.from({ length: 10 }, () => randomBytes(16).toString('hex').toUpperCase()); }
export function digestRecoveryCode(code: string): string {
  if (!/^[A-Fa-f0-9]{32}$/.test(code)) throw new Error('Recovery code is malformed.');
  return createHash('sha256').update(code.toLowerCase(), 'utf8').digest('hex');
}
function base32(bytes: Buffer): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0; let value = 0; let output = '';
  for (const byte of bytes) { value = (value << 8) | byte; bits += 8; while (bits >= 5) { output += alphabet[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) output += alphabet[(value << (5 - bits)) & 31];
  return output;
}
async function rollback(client: PoolClient) { try { await client.query('ROLLBACK'); } catch { /* preserve original failure */ } }

async function verifiedSession(client: PoolClient, input: { sessionToken: string; realm: MfaRealm; currentPassword: string }): Promise<string | null> {
  const session = await client.query<{ id: string; principal_id: string; principal_epoch: string; security_epoch: string; secret_hash: string }>(
    `SELECT s.id,s.principal_id,s.principal_epoch,p.security_epoch,c.secret_hash
     FROM aos_identity.session s JOIN aos_identity.principal p ON p.id=s.principal_id AND p.realm=s.audience
     JOIN aos_identity.credential c ON c.principal_id=p.id AND c.kind='password' AND c.revoked_at IS NULL
     JOIN aos_identity.contact a ON a.principal_id=p.id AND a.realm=p.realm AND a.kind='email' AND a.status='verified'
     WHERE s.token_digest=$1 AND s.audience=$2 AND s.revoked_at IS NULL AND s.idle_expires_at>clock_timestamp()
       AND s.absolute_expires_at>clock_timestamp() AND p.status='active'
     FOR UPDATE OF s,p`, [challengeTokenDigest(input.sessionToken), input.realm]);
  const row = session.rows[0];
  if (!row || row.principal_epoch !== row.security_epoch || !await verifyPassword(row.secret_hash, input.currentPassword)) return null;
  return row.principal_id;
}

/** Start a single pending, encrypted, ten-minute TOTP ceremony after live-session and password re-verification. */
export async function beginTotpEnrollment(pool: Pool, keys: MfaKeyProvider, input: { sessionToken: string; realm: MfaRealm; currentPassword: string }): Promise<{ enrollmentId: string; secret: string; otpauthUri: string } | null> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const principalId = await verifiedSession(client, input);
    if (!principalId) { await client.query('ROLLBACK'); return null; }
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`mfa-enrollment:${principalId}`]);
    await client.query(`UPDATE aos_identity.mfa_enrollment SET status='expired',consumed_at=clock_timestamp()
      WHERE principal_id=$1 AND status='pending' AND expires_at<=clock_timestamp()`, [principalId]);
    const active = await client.query(`SELECT 1 FROM aos_identity.mfa_enrollment WHERE principal_id=$1 AND status='pending' FOR UPDATE`, [principalId]);
    const factor = await client.query(`SELECT 1 FROM aos_identity.factor WHERE principal_id=$1 AND factor_type='totp' AND verified_at IS NOT NULL AND revoked_at IS NULL`, [principalId]);
    if (active.rowCount || factor.rowCount) { await client.query('ROLLBACK'); return null; }
    const seed = newTotpSecret();
    const encrypted = await encryptMfaSecret(keys, principalId, 'totp-enrollment', seed);
    const expiry = new Date(Date.now() + ENROLLMENT_TTL_MS);
    const inserted = await client.query<{ id: string }>(`INSERT INTO aos_identity.mfa_enrollment(principal_id,encrypted_seed,encryption_key_version,expires_at)
      VALUES($1,$2,$3,$4) RETURNING id`, [principalId, encrypted.ciphertext, encrypted.keyVersion, expiry]);
    await client.query(`INSERT INTO aos_identity.identity_event(principal_id,action,result,risk_class) VALUES($1,'totp-enrollment-started','record','sensitive')`, [principalId]);
    await client.query('COMMIT');
    const secret = base32(seed);
    const label = encodeURIComponent(`Aviation OS:${input.realm}-${principalId}`);
    return { enrollmentId: inserted.rows[0]!.id, secret, otpauthUri: `otpauth://totp/${label}?secret=${secret}&issuer=Aviation%20OS&algorithm=SHA1&digits=6&period=30` };
  } catch (error) { await rollback(client); throw error; } finally { client.release(); }
}

/** Confirm enrollment once; persists the first accepted step as consumed to prevent immediate login replay. */
export async function confirmTotpEnrollment(pool: Pool, keys: MfaKeyProvider, input: { sessionToken: string; realm: MfaRealm; currentPassword: string; enrollmentId: string; code: string }): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const principalId = await verifiedSession(client, input);
    if (!principalId) { await client.query('ROLLBACK'); return false; }
    const enrollment = await client.query<{ encrypted_seed: Buffer; encryption_key_version: string; attempts: number }>(
      `SELECT encrypted_seed,encryption_key_version,attempts FROM aos_identity.mfa_enrollment
       WHERE id=$1 AND principal_id=$2 AND status='pending' AND expires_at>clock_timestamp() FOR UPDATE`, [input.enrollmentId, principalId]);
    if (!enrollment.rowCount || enrollment.rows[0]!.attempts >= 5) { await client.query('ROLLBACK'); return false; }
    const row = enrollment.rows[0]!;
    const seed = await decryptMfaSecret(keys, principalId, 'totp-enrollment', { ciphertext: row.encrypted_seed, keyVersion: row.encryption_key_version });
    const counter = verifyTotp(seed, input.code);
    if (counter === null) {
      await client.query(`UPDATE aos_identity.mfa_enrollment SET attempts=attempts+1 WHERE id=$1`, [input.enrollmentId]);
      await client.query(`INSERT INTO aos_identity.identity_event(principal_id,action,result,risk_class) VALUES($1,'totp-enrollment-confirmation','deny','sensitive')`, [principalId]);
      await client.query('COMMIT');
      return false;
    }
    const active = await client.query(`SELECT 1 FROM aos_identity.factor WHERE principal_id=$1 AND factor_type='totp' AND verified_at IS NOT NULL AND revoked_at IS NULL FOR UPDATE`, [principalId]);
    if (active.rowCount) { await client.query('ROLLBACK'); return false; }
    const protectedSecret = await encryptMfaSecret(keys, principalId, 'totp-factor', seed);
    await client.query(`INSERT INTO aos_identity.factor(principal_id,factor_type,encrypted_seed,encryption_key_version,counter,verified_at)
      VALUES($1,'totp',$2,$3,$4,clock_timestamp())`, [principalId, protectedSecret.ciphertext, protectedSecret.keyVersion, counter]);
    await client.query(`UPDATE aos_identity.mfa_enrollment SET status='confirmed',consumed_at=clock_timestamp() WHERE id=$1`, [input.enrollmentId]);
    // Enrollment changes authentication policy: revoke prior sessions so none retain password-only assurance.
    await client.query(`UPDATE aos_identity.session SET revoked_at=clock_timestamp() WHERE principal_id=$1 AND revoked_at IS NULL`, [principalId]);
    await client.query(`INSERT INTO aos_identity.identity_event(principal_id,action,result,risk_class) VALUES($1,'totp-enrollment-confirmed','allow','sensitive')`, [principalId]);
    await client.query(`INSERT INTO aos_identity.security_notification(principal_id,event_type) VALUES($1,'mfa-enrolled')`, [principalId]);
    await client.query('COMMIT');
    return true;
  } catch (error) { await rollback(client); throw error; } finally { client.release(); }
}

/** Cancel only the caller's still-pending enrollment; terminal history is retained. */
export async function cancelTotpEnrollment(pool: Pool, input: { sessionToken: string; realm: MfaRealm; currentPassword: string; enrollmentId: string }): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const principalId = await verifiedSession(client, input);
    if (!principalId) { await client.query('ROLLBACK'); return false; }
    const result = await client.query(`UPDATE aos_identity.mfa_enrollment SET status='cancelled',consumed_at=clock_timestamp()
      WHERE id=$1 AND principal_id=$2 AND status='pending' AND expires_at>clock_timestamp() RETURNING id`, [input.enrollmentId, principalId]);
    if (result.rowCount) await client.query(`INSERT INTO aos_identity.identity_event(principal_id,action,result,risk_class) VALUES($1,'totp-enrollment-cancelled','record','sensitive')`, [principalId]);
    await client.query('COMMIT'); return result.rowCount === 1;
  } catch (error) { await rollback(client); throw error; } finally { client.release(); }
}

/** Replaces recovery codes only after current-password and fresh TOTP verification; plaintext is returned once. */
export async function replaceRecoveryCodes(pool: Pool, keys: MfaKeyProvider, input: { sessionToken: string; realm: MfaRealm; currentPassword: string; totpCode: string }): Promise<string[] | null> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const principalId = await verifiedSession(client, input);
    if (!principalId) { await client.query('ROLLBACK'); return null; }
    if (!await verifyTotpFactor(client, keys, principalId, input.totpCode)) { await client.query('COMMIT'); return null; }
    const codes = generateRecoveryCodes();
    await client.query(`UPDATE aos_identity.recovery_code SET used_at=clock_timestamp() WHERE principal_id=$1 AND used_at IS NULL`, [principalId]);
    for (const code of codes) {
      await client.query(`INSERT INTO aos_identity.recovery_code(principal_id,digest) VALUES($1,$2)`, [principalId, digestRecoveryCode(code)]);
    }
    await client.query(`INSERT INTO aos_identity.identity_event(principal_id,action,result,risk_class) VALUES($1,'recovery-codes-replaced','allow','sensitive')`, [principalId]);
    await client.query(`INSERT INTO aos_identity.security_notification(principal_id,event_type) VALUES($1,'recovery-codes-replaced')`, [principalId]);
    await client.query('COMMIT');
    return codes;
  } catch (error) { await rollback(client); throw error; } finally { client.release(); }
}

/** Disable the caller's TOTP only after live-session, password and fresh non-replayed TOTP proof. */
export async function disableTotpFactor(pool: Pool, keys: MfaKeyProvider, input: { sessionToken: string; realm: MfaRealm; currentPassword: string; totpCode: string }): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const principalId = await verifiedSession(client, input);
    if (!principalId) { await client.query('ROLLBACK'); return false; }
    if (!await verifyTotpFactor(client, keys, principalId, input.totpCode)) { await client.query('COMMIT'); return false; }
    const disabled = await client.query(`UPDATE aos_identity.factor SET revoked_at=clock_timestamp()
      WHERE principal_id=$1 AND factor_type='totp' AND verified_at IS NOT NULL AND revoked_at IS NULL RETURNING id`, [principalId]);
    if (disabled.rowCount !== 1) { await client.query('ROLLBACK'); return false; }
    await client.query(`UPDATE aos_identity.principal SET security_epoch=security_epoch+1,updated_at=clock_timestamp() WHERE id=$1`, [principalId]);
    await client.query(`UPDATE aos_identity.session SET revoked_at=clock_timestamp() WHERE principal_id=$1 AND revoked_at IS NULL`, [principalId]);
    await client.query(`INSERT INTO aos_identity.identity_event(principal_id,action,result,risk_class) VALUES($1,'totp-factor-disabled','allow','sensitive')`, [principalId]);
    await client.query(`INSERT INTO aos_identity.security_notification(principal_id,event_type) VALUES($1,'mfa-disabled')`, [principalId]);
    await client.query('COMMIT');
    return true;
  } catch (error) { await rollback(client); throw error; } finally { client.release(); }
}

/** Exposes decryption only to server-side MFA operations; regular route handlers never receive seed bytes. */
export async function verifyTotpFactor(client: PoolClient, keys: MfaKeyProvider, principalId: string, code: string): Promise<boolean> {
  const factor = await client.query<{ id: string; encrypted_seed: Buffer; encryption_key_version: string; counter: string }>(
    `SELECT id,encrypted_seed,encryption_key_version,counter FROM aos_identity.factor
     WHERE principal_id=$1 AND factor_type='totp' AND verified_at IS NOT NULL AND revoked_at IS NULL FOR UPDATE`, [principalId]);
  if (!factor.rowCount) return false;
  const row = factor.rows[0]!;
  const secret = await decryptMfaSecret(keys, principalId, 'totp-factor', { ciphertext: row.encrypted_seed, keyVersion: row.encryption_key_version });
  const matched = verifyTotp(secret, code);
  if (matched === null || matched <= Number(row.counter)) {
    await client.query(`INSERT INTO aos_identity.identity_event(principal_id,action,result,risk_class) VALUES($1,'totp-authentication','deny','authentication')`, [principalId]);
    return false;
  }
  const updated = await client.query(`UPDATE aos_identity.factor SET counter=$2 WHERE id=$1 AND counter<$2 AND revoked_at IS NULL RETURNING id`, [row.id, matched]);
  if (updated.rowCount === 1) await client.query(`INSERT INTO aos_identity.identity_event(principal_id,action,result,risk_class) VALUES($1,'totp-authentication','allow','authentication')`, [principalId]);
  return updated.rowCount === 1;
}

