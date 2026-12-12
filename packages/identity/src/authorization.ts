import 'server-only';
import type { Pool } from 'pg';
import { challengeTokenDigest } from './index';
import { resolveSession, type IdentityRealm } from './service';

export type Portal = 'system' | 'admin' | 'firm' | 'worker' | 'customer';
export interface AuthorizationDecision { allowed: boolean; principalId: string | null; realm: IdentityRealm | null; tenantId: string | null; reason: string; }
const portalRealm: Record<Portal, IdentityRealm> = { system: 'system', admin: 'admin', firm: 'member', worker: 'member', customer: 'customer' };
const validPermission = /^[a-z][a-z0-9_.-]{1,100}$/;

/**
 * Authorize one server-defined capability against a live opaque session, current membership,
 * tenant-bound resource and owner. The caller must supply a capability constant, never request data.
 * All outcomes are recorded in the authorization audit table; missing state denies.
 */
export async function authorizeResource(pool: Pool, input: {
  token: string; portal: Portal; resourceId: string; permission: string;
}): Promise<AuthorizationDecision> {
  if (!validPermission.test(input.permission) || !/^[0-9a-f-]{36}$/i.test(input.resourceId) || !/^[A-Za-z0-9_-]{43}$/.test(input.token)) {
    return { allowed: false, principalId: null, realm: null, tenantId: null, reason: 'invalid_context' };
  }
  const realm = portalRealm[input.portal];
  const session = await resolveSession(pool, { token: input.token, realm });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let decision: AuthorizationDecision = { allowed: false, principalId: session?.principalId ?? null, realm: session?.realm ?? null, tenantId: null, reason: 'no_valid_session' };
    if (session) {
      const query = await client.query<{ tenant_id: string; allowed: boolean; reason: string }>(
        `WITH target AS (
           SELECT r.id,r.tenant_id,r.owner_principal_id,t.kind AS tenant_kind,t.status AS tenant_status
           FROM aos_authz.resource r JOIN aos_authz.tenant t ON t.id=r.tenant_id WHERE r.id=$1
         ), auth AS (
           SELECT p.id AS principal_id,p.realm,s.id AS session_id,s.assurance
           FROM aos_identity.session s JOIN aos_identity.principal p ON p.id=s.principal_id AND p.realm=s.audience
           WHERE s.token_digest=$2 AND s.audience=$3
             AND s.principal_epoch=p.security_epoch AND p.status='active' AND s.revoked_at IS NULL
             AND s.idle_expires_at>clock_timestamp() AND s.absolute_expires_at>clock_timestamp()
         ), membership AS (
           SELECT m.id,m.tenant_id,m.principal_id
           FROM aos_authz.membership m JOIN auth a ON a.principal_id=m.principal_id AND a.realm=m.realm
           JOIN aos_authz.tenant t ON t.id=m.tenant_id
           WHERE m.status='active' AND t.status='active'
             AND (($4='firm' AND t.kind='firm') OR ($4='worker' AND t.kind='firm') OR ($4='customer' AND t.kind='customer'))
         ), granted AS (
           SELECT 1 FROM membership m WHERE m.tenant_id=(SELECT tenant_id FROM target)
             AND (EXISTS (SELECT 1 FROM aos_authz.membership_role mr JOIN aos_authz.role_permission rp ON rp.role=mr.role
                          WHERE mr.membership_id=m.id AND rp.permission=$5 AND (mr.expires_at IS NULL OR mr.expires_at>clock_timestamp()))
               OR EXISTS (SELECT 1 FROM aos_authz.membership_permission mp WHERE mp.membership_id=m.id AND mp.permission=$5
                          AND (mp.expires_at IS NULL OR mp.expires_at>clock_timestamp())))
         ), privileged AS (
           SELECT 1 FROM auth a JOIN aos_authz.privileged_authority pa ON pa.principal_id=a.principal_id AND pa.realm=a.realm
           WHERE pa.permission=$5 AND pa.status='active' AND (pa.expires_at IS NULL OR pa.expires_at>clock_timestamp())
             AND ((a.realm='admin' AND a.assurance IN ('mfa','phishing-resistant')) OR (a.realm='system' AND a.assurance='phishing-resistant'))
         ), verdict AS (
           SELECT t.tenant_id,
             CASE
               WHEN NOT EXISTS (SELECT 1 FROM auth) THEN false
               WHEN t.id IS NULL OR t.tenant_status<>'active' THEN false
               WHEN $4 IN ('system','admin') THEN EXISTS (SELECT 1 FROM privileged)
               WHEN $4='customer' THEN EXISTS (SELECT 1 FROM membership m WHERE m.tenant_id=t.tenant_id AND m.principal_id=t.owner_principal_id) AND EXISTS (SELECT 1 FROM granted)
               ELSE EXISTS (SELECT 1 FROM membership m WHERE m.tenant_id=t.tenant_id) AND EXISTS (SELECT 1 FROM granted)
             END AS allowed,
             CASE WHEN NOT EXISTS (SELECT 1 FROM auth) THEN 'no_valid_session'
                  WHEN t.id IS NULL THEN 'resource_not_found'
                  WHEN t.tenant_status<>'active' THEN 'tenant_inactive'
                  WHEN $4 IN ('system','admin') AND NOT EXISTS (SELECT 1 FROM privileged) THEN 'missing_privileged_authority'
                  WHEN $4='customer' AND NOT EXISTS (SELECT 1 FROM membership m WHERE m.tenant_id=t.tenant_id AND m.principal_id=t.owner_principal_id) THEN 'not_owner'
                  WHEN NOT EXISTS (SELECT 1 FROM granted) THEN 'permission_not_granted'
                  ELSE 'permitted' END AS reason
           FROM (SELECT 1) seed LEFT JOIN target t ON true
         )
         SELECT tenant_id,allowed,reason FROM verdict`,
        [input.resourceId, challengeTokenDigest(input.token), realm, input.portal, input.permission]);
      const row = query.rows[0];
      if (row) decision = { allowed: row.allowed, principalId: session.principalId, realm, tenantId: row.tenant_id ?? null, reason: row.reason };
    }
    await client.query(
      `INSERT INTO aos_authz.decision_audit(principal_id,realm,action,resource_id,tenant_id,decision,reason)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [decision.principalId, realm, input.permission, input.resourceId, decision.tenantId, decision.allowed ? 'allow' : 'deny', decision.reason]);
    await client.query('COMMIT');
    return decision;
  } catch (error) { try { await client.query('ROLLBACK'); } catch { /* preserve original */ } throw error; }
  finally { client.release(); }
}
