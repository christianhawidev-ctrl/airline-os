import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { Client, Pool } from 'pg';
import { challengeTokenDigest, contactLookupDigest, hashPassword, totpCode } from '../../packages/identity/src/index';
import { beginTotpEnrollment, confirmTotpEnrollment, digestRecoveryCode, disableTotpFactor, replaceRecoveryCodes, verifyTotpFactor } from '../../packages/identity/src/mfa';
import { completeMfaLogin } from '../../packages/identity/src/mfa-login';
import { authenticateWithPassword, type MfaLoginChallenge } from '../../packages/identity/src/service';
import { LocalDevelopmentMfaKeyProvider } from '../../packages/identity/src/mfa-crypto';

const url = process.env.DATABASE_URL;
const client = url ? new Client({ connectionString: url, application_name: 'aviation-os-mfa-test' }) : undefined;
if (client) await client.connect();
afterAll(async () => { await client?.end(); });
function decodeBase32(value: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0; let buffer = 0; const out: number[] = [];
  for (const char of value) { buffer = (buffer << 5) | alphabet.indexOf(char); bits += 5; if (bits >= 8) { out.push((buffer >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}

describe('PostgreSQL MFA lifecycle', () => {
  it.skipIf(!client)('persists encrypted enrollment and confirms once, consuming the confirmation counter', async () => {
    process.env.CONTACT_ENCRYPTION_KEY ??= Buffer.alloc(32, 0x31).toString('base64');
    process.env.CONTACT_LOOKUP_KEY ??= Buffer.alloc(32, 0x42).toString('base64');
    const pool = new Pool({ connectionString: url, max: 6 });
    const realm = 'customer';
    const email = `mfa-${randomUUID()}@example.test`;
    const emailDigest = contactLookupDigest(email);
    const token = randomUUID().replaceAll('-', '').padEnd(43, 'x').slice(0, 43);
    const principal = await pool.query<{ id: string; security_epoch: string }>("INSERT INTO aos_identity.principal(realm,status) VALUES('customer','active') RETURNING id,security_epoch");
    const id = principal.rows[0]!.id;
    try {
      await pool.query("INSERT INTO aos_identity.credential(principal_id,kind,secret_hash) VALUES($1,'password',$2)", [id, await hashPassword('mfa enrollment test password long enough')]);
      await pool.query("INSERT INTO aos_identity.contact(principal_id,realm,kind,encrypted_value,encryption_key_version,lookup_digest,status,verified_at) VALUES($1,'customer','email',$2,'fixture-v1',$3,'verified',clock_timestamp())", [id, Buffer.from('not-a-real-email'), emailDigest]);
      await pool.query("INSERT INTO aos_identity.session(principal_id,token_digest,audience,principal_epoch,assurance,authenticated_at,idle_expires_at,absolute_expires_at) VALUES($1,$2,'customer',$3,'password',clock_timestamp(),clock_timestamp()+interval '20 minutes',clock_timestamp()+interval '4 hours')", [id, challengeTokenDigest(token), principal.rows[0]!.security_epoch]);
      const keys = new LocalDevelopmentMfaKeyProvider('test-v1', Buffer.alloc(32, 0x52), 'test');
      const input = { sessionToken: token, realm, currentPassword: 'mfa enrollment test password long enough' } as const;
      const enrollment = await beginTotpEnrollment(pool, keys, input);
      expect(enrollment).not.toBeNull();
      const stored = await pool.query<{ encrypted_seed: Buffer; status: string }>('SELECT encrypted_seed,status FROM aos_identity.mfa_enrollment WHERE id=$1', [enrollment!.enrollmentId]);
      expect(stored.rows[0]!.status).toBe('pending');
      const seed = decodeBase32(enrollment!.secret);
      expect(stored.rows[0]!.encrypted_seed.equals(seed)).toBe(false);
      const counter = Math.floor(Date.now() / 30_000);
      expect(await confirmTotpEnrollment(pool, keys, { ...input, enrollmentId: enrollment!.enrollmentId, code: totpCode(seed, counter) })).toBe(true);
      expect(await confirmTotpEnrollment(pool, keys, { ...input, enrollmentId: enrollment!.enrollmentId, code: totpCode(seed, counter + 1) })).toBe(false);
      const factor = await pool.query<{ encrypted_seed: Buffer; counter: string }>("SELECT encrypted_seed,counter FROM aos_identity.factor WHERE principal_id=$1 AND factor_type='totp' AND revoked_at IS NULL", [id]);
      expect(factor.rowCount).toBe(1);
      expect(Number(factor.rows[0]!.counter)).toBe(counter);
      expect(factor.rows[0]!.encrypted_seed.equals(seed)).toBe(false);
      const revokedSession = await pool.query("SELECT revoked_at FROM aos_identity.session WHERE token_digest=$1", [challengeTokenDigest(token)]);
      expect(revokedSession.rows[0]!.revoked_at).not.toBeNull();

      const authentication = await authenticateWithPassword(pool, { realm, email, password: 'mfa enrollment test password long enough' }, { allowMfaChallenge: true });
      expect(authentication && 'challengeToken' in authentication).toBe(true);
      if (!authentication || !('challengeToken' in authentication)) throw new Error('Expected an MFA challenge.');
      const loginCounter = counter + 1;
      const validCode = totpCode(seed, loginCounter);
      const wrongCode = String((Number(validCode) + 1) % 1_000_000).padStart(6, '0');
      expect(await completeMfaLogin(pool, keys, { realm, challengeToken: authentication.challengeToken, code: wrongCode })).toBeNull();
      const completions = await Promise.all([
        completeMfaLogin(pool, keys, { realm, challengeToken: authentication.challengeToken, code: validCode }),
        completeMfaLogin(pool, keys, { realm, challengeToken: authentication.challengeToken, code: validCode }),
      ]);
      expect(completions.filter(Boolean)).toHaveLength(1);
      expect(completions.find(Boolean)).toMatchObject({ realm, assurance: 'mfa' });
      const loginSession = completions.find((result) => result !== null)!;
      const currentStep = Math.floor(Date.now() / 30_000);
      if (currentStep <= loginCounter) await new Promise((resolve) => setTimeout(resolve, (loginCounter + 1) * 30_000 - Date.now() + 100));
      const recoveryCodes = await replaceRecoveryCodes(pool, keys, { sessionToken: loginSession.token, realm, currentPassword: 'mfa enrollment test password long enough', totpCode: totpCode(seed, Math.floor(Date.now() / 30_000)) });
      expect(recoveryCodes).toHaveLength(10);
      if (!recoveryCodes) throw new Error('Expected generated recovery codes.');
      const storedCodes = await pool.query<{ digest: string; used_at: Date | null }>('SELECT digest,used_at FROM aos_identity.recovery_code WHERE principal_id=$1', [id]);
      expect(storedCodes.rows).toHaveLength(10);
      expect(storedCodes.rows.some(({ digest }) => recoveryCodes!.includes(digest))).toBe(false);
      const recoveryLogins = await Promise.all([
        authenticateWithPassword(pool, { realm, email, password: 'mfa enrollment test password long enough' }, { allowMfaChallenge: true }),
        authenticateWithPassword(pool, { realm, email, password: 'mfa enrollment test password long enough' }, { allowMfaChallenge: true }),
      ]);
      const challenges = recoveryLogins.filter((result): result is MfaLoginChallenge => Boolean(result && 'challengeToken' in result));
      expect(challenges).toHaveLength(2);
      const recoveries = await Promise.all(challenges.map((challenge) => completeMfaLogin(pool, keys, { realm, challengeToken: challenge.challengeToken, code: recoveryCodes![0]! })));
      expect(recoveries.filter(Boolean)).toHaveLength(1);
      const consumedCode = await pool.query('SELECT used_at FROM aos_identity.recovery_code WHERE principal_id=$1 AND digest=$2', [id, digestRecoveryCode(recoveryCodes[0]!)]);
      expect(consumedCode.rows[0]!.used_at).not.toBeNull();

      const checkSameCounter = async () => {
        const connection = await pool.connect();
        try { await connection.query('BEGIN'); const ok = await verifyTotpFactor(connection, keys, id, totpCode(seed, counter)); await connection.query('COMMIT'); return ok; }
        catch (error) { await connection.query('ROLLBACK'); throw error; }
        finally { connection.release(); }
      };
      expect(await Promise.all([checkSameCounter(), checkSameCounter()])).toEqual([false, false]);

      expect(await disableTotpFactor(pool, keys, { sessionToken: 'invalid-session-token', realm, currentPassword: 'mfa enrollment test password long enough', totpCode: totpCode(seed, Math.floor(Date.now() / 30_000) + 2) })).toBe(false);
      expect(await disableTotpFactor(pool, keys, { sessionToken: loginSession.token, realm, currentPassword: 'wrong password that is long enough', totpCode: totpCode(seed, Math.floor(Date.now() / 30_000) + 2) })).toBe(false);
      let disableCounter = Math.floor(Date.now() / 30_000);
      if (disableCounter <= Number((await pool.query<{ counter: string }>("SELECT counter FROM aos_identity.factor WHERE principal_id=$1 AND factor_type='totp' AND revoked_at IS NULL", [id])).rows[0]!.counter)) {
        await new Promise((resolve) => setTimeout(resolve, (disableCounter + 1) * 30_000 - Date.now() + 100));
        disableCounter = Math.floor(Date.now() / 30_000);
      }
      expect(await disableTotpFactor(pool, keys, { sessionToken: loginSession.token, realm, currentPassword: 'mfa enrollment test password long enough', totpCode: totpCode(seed, disableCounter) })).toBe(true);
      expect(await disableTotpFactor(pool, keys, { sessionToken: loginSession.token, realm, currentPassword: 'mfa enrollment test password long enough', totpCode: totpCode(seed, disableCounter + 1) })).toBe(false);
      const disabledState = await pool.query<{ revoked_at: Date | null; security_epoch: string; event_count: string }>(`SELECT f.revoked_at,p.security_epoch,
        (SELECT count(*) FROM aos_identity.identity_event e WHERE e.principal_id=p.id AND e.action='totp-factor-disabled' AND e.result='allow') AS event_count
        FROM aos_identity.factor f JOIN aos_identity.principal p ON p.id=f.principal_id WHERE f.principal_id=$1 AND f.factor_type='totp' ORDER BY f.created_at DESC LIMIT 1`, [id]);
      expect(disabledState.rows[0]!.revoked_at).not.toBeNull();
      expect(Number(disabledState.rows[0]!.security_epoch)).toBeGreaterThan(Number(principal.rows[0]!.security_epoch));
      expect(disabledState.rows[0]!.event_count).toBe('1');
      const notification = await pool.query("SELECT event_type FROM aos_identity.security_notification WHERE principal_id=$1 AND event_type='mfa-disabled'", [id]);
      expect(notification.rowCount).toBe(1);
      const disabledSession = await pool.query<{ revoked_at: Date | null }>('SELECT revoked_at FROM aos_identity.session WHERE token_digest=$1', [challengeTokenDigest(loginSession.token)]);
      expect(disabledSession.rows[0]!.revoked_at).not.toBeNull();
    } finally {
      await pool.query('DELETE FROM aos_identity.session WHERE principal_id=$1', [id]);
      await pool.query('DELETE FROM aos_identity.security_notification WHERE principal_id=$1', [id]);
      await pool.query('DELETE FROM aos_identity.identity_event WHERE principal_id=$1', [id]);
      await pool.query('DELETE FROM aos_identity.factor WHERE principal_id=$1', [id]);
      await pool.query('DELETE FROM aos_identity.recovery_code WHERE principal_id=$1', [id]);
      await pool.query('DELETE FROM aos_identity.challenge WHERE principal_id=$1', [id]);
      await pool.query('DELETE FROM aos_identity.mfa_enrollment WHERE principal_id=$1', [id]);
      await pool.query('DELETE FROM aos_identity.contact WHERE principal_id=$1', [id]);
      await pool.query('DELETE FROM aos_identity.credential WHERE principal_id=$1', [id]);
      await pool.query('DELETE FROM aos_identity.principal WHERE id=$1', [id]);
      await pool.end();
    }
  }, 90_000);
});
