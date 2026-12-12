import 'server-only';
import type { Pool } from 'pg';
import { challengeTokenDigest, newChallengeToken } from './index';
import { digestRecoveryCode, verifyTotpFactor } from './mfa';
import type { MfaKeyProvider } from './mfa-crypto';

export type MfaLoginRealm = 'applicant' | 'member' | 'customer';
export interface MfaLoginSession { principalId: string; realm: MfaLoginRealm; token: string; assurance: 'mfa'; idleExpiresAt: Date; absoluteExpiresAt: Date; }
const IDLE_MS = 30 * 60_000;
const ABSOLUTE_MS = 12 * 60 * 60_000;

/** After password verification, persist an opaque, five-minute, single-use second-factor challenge. */
export async function issueMfaLoginChallenge(pool: Pool, principalId: string, realm: MfaLoginRealm): Promise<{ challengeToken: string; realm: MfaLoginRealm; expiresAt: Date } | null> {
  const client = await pool.connect(); const token = newChallengeToken(); const expiresAt = new Date(Date.now() + 5 * 60_000);
  try {
    await client.query('BEGIN');
    const principal = await client.query(`SELECT id FROM aos_identity.principal WHERE id=$1 AND realm=$2 AND status='active' FOR UPDATE`, [principalId, realm]);
    const factor = await client.query(`SELECT id FROM aos_identity.factor WHERE principal_id=$1 AND factor_type='totp' AND verified_at IS NOT NULL AND revoked_at IS NULL`, [principalId]);
    if (!principal.rowCount || !factor.rowCount) { await client.query('ROLLBACK'); return null; }
    await client.query(`INSERT INTO aos_identity.challenge(principal_id,purpose,audience,token_digest,expires_at)
      VALUES($1,'mfa-login',$2,$3,$4)`, [principalId, realm, challengeTokenDigest(token), expiresAt]);
    await client.query(`INSERT INTO aos_identity.identity_event(principal_id,action,result,risk_class) VALUES($1,'mfa-login-challenge','record','authentication')`, [principalId]);
    await client.query('COMMIT'); return { challengeToken: token, realm, expiresAt };
  } catch (error) { try { await client.query('ROLLBACK'); } catch { /* preserve source failure */ } throw error; }
  finally { client.release(); }
}

/** Consume MFA challenge, TOTP counter and session creation in one serializable decision transaction. */
export async function completeMfaLogin(pool: Pool, keys: MfaKeyProvider, input: { challengeToken: string; realm: MfaLoginRealm; code: string }): Promise<MfaLoginSession | null> {
  const client = await pool.connect(); const digest = challengeTokenDigest(input.challengeToken); const token = newChallengeToken();
  try {
    await client.query('BEGIN');
    const challenge = await client.query<{ id: string; principal_id: string; created_at: Date; attempts: number; security_epoch: string }>(
      `SELECT c.id,c.principal_id,c.created_at,c.attempts,p.security_epoch
       FROM aos_identity.challenge c JOIN aos_identity.principal p ON p.id=c.principal_id AND p.realm=c.audience
       WHERE c.token_digest=$1 AND c.purpose='mfa-login' AND c.audience=$2 AND p.status='active'
       AND c.consumed_at IS NULL AND c.expires_at>clock_timestamp() AND c.attempts<5 FOR UPDATE OF c,p`, [digest, input.realm]);
    if (!challenge.rowCount) { await client.query('ROLLBACK'); return null; }
    const row = challenge.rows[0]!;
    let accepted = false;
    if (/^\d{6}$/.test(input.code)) {
      accepted = await verifyTotpFactor(client, keys, row.principal_id, input.code);
    } else if (/^[A-Fa-f0-9]{32}$/.test(input.code)) {
      const recoveryDigest = digestRecoveryCode(input.code);
      const consumedRecovery = await client.query(`UPDATE aos_identity.recovery_code SET used_at=clock_timestamp()
        WHERE principal_id=$1 AND digest=$2 AND used_at IS NULL AND (expires_at IS NULL OR expires_at>clock_timestamp()) RETURNING id`, [row.principal_id, recoveryDigest]);
      accepted = consumedRecovery.rowCount === 1;
      await client.query(`INSERT INTO aos_identity.identity_event(principal_id,action,result,risk_class) VALUES($1,'recovery-code-authentication',$2,'authentication')`, [row.principal_id, accepted ? 'allow' : 'deny']);
    } else {
      await client.query(`INSERT INTO aos_identity.identity_event(principal_id,action,result,risk_class) VALUES($1,'mfa-authentication','deny','authentication')`, [row.principal_id]);
    }
    if (!accepted) {
      await client.query(`UPDATE aos_identity.challenge SET attempts=attempts+1,consumed_at=CASE WHEN attempts>=4 THEN clock_timestamp() ELSE consumed_at END WHERE id=$1`, [row.id]);
      await client.query('COMMIT'); return null;
    }
    const now = new Date(); const absoluteExpiresAt = new Date(row.created_at.getTime() + ABSOLUTE_MS);
    if (now.getTime() >= absoluteExpiresAt.getTime()) { await client.query('ROLLBACK'); return null; }
    const idleExpiresAt = new Date(Math.min(now.getTime() + IDLE_MS, absoluteExpiresAt.getTime()));
    const consumed = await client.query(`UPDATE aos_identity.challenge SET consumed_at=clock_timestamp() WHERE id=$1 AND consumed_at IS NULL RETURNING id`, [row.id]);
    if (consumed.rowCount !== 1) { await client.query('ROLLBACK'); return null; }
    await client.query(`INSERT INTO aos_identity.session(principal_id,token_digest,audience,principal_epoch,assurance,authenticated_at,idle_expires_at,absolute_expires_at)
      VALUES($1,$2,$3,$4,'mfa',$5,$6,$7)`, [row.principal_id, challengeTokenDigest(token), input.realm, row.security_epoch, now, idleExpiresAt, absoluteExpiresAt]);
    await client.query(`INSERT INTO aos_identity.identity_event(principal_id,action,result,risk_class) VALUES($1,'mfa-session-issued','allow','authentication')`, [row.principal_id]);
    await client.query('COMMIT');
    return { principalId: row.principal_id, realm: input.realm, token, assurance: 'mfa', idleExpiresAt, absoluteExpiresAt };
  } catch (error) { try { await client.query('ROLLBACK'); } catch { /* preserve source failure */ } throw error; }
  finally { client.release(); }
}
