import 'server-only';
import type { Pool, PoolClient } from 'pg';
import { challengeTokenDigest, contactLookupDigest, newChallengeToken, normalizeEmail } from './index';
import { resolveSession } from './service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ROLE = /^[a-z][a-z0-9_.-]{1,60}$/;
export type MemberRealm = 'member' | 'customer';
export interface InvitationInput { actorToken: string; tenantId: string; realm: MemberRealm; email: string; role: string; department?: string; }

async function actorCan(pool: Pool, actorToken: string, tenantId: string, permission: string, db: Pool | PoolClient = pool): Promise<string | null> {
  if (!UUID.test(tenantId) || !/^[A-Za-z0-9_-]{43}$/.test(actorToken)) return null;
  const tenant = await db.query<{ kind: string }>("SELECT kind FROM aos_authz.tenant WHERE id=$1 AND status='active'", [tenantId]);
  const kind = tenant.rows[0]?.kind;
  if (kind !== 'firm' && kind !== 'customer') return null;
  const realm = kind === 'firm' ? 'member' : 'customer';
  const session = await resolveSession(pool, { token: actorToken, realm });
  if (!session) return null;
  const result = await db.query<{ principal_id: string }>(
    `SELECT m.principal_id FROM aos_authz.membership m
     JOIN aos_authz.tenant t ON t.id=m.tenant_id AND t.kind=$4 AND t.status='active'
     JOIN aos_identity.session s ON s.principal_id=m.principal_id AND s.audience=m.realm
     JOIN aos_identity.principal p ON p.id=s.principal_id AND p.realm=s.audience
     WHERE m.tenant_id=$1 AND m.principal_id=$2 AND m.realm=$5 AND m.status='active'
       AND p.status='active' AND s.token_digest=$3 AND s.principal_epoch=p.security_epoch
       AND s.revoked_at IS NULL AND s.idle_expires_at>clock_timestamp() AND s.absolute_expires_at>clock_timestamp()
       AND (EXISTS (SELECT 1 FROM aos_authz.membership_role mr JOIN aos_authz.role_permission rp ON rp.role=mr.role
                    WHERE mr.membership_id=m.id AND rp.permission=$6 AND NOT rp.sensitive
                      AND (mr.expires_at IS NULL OR mr.expires_at>clock_timestamp()))
         OR EXISTS (SELECT 1 FROM aos_authz.membership_permission mp WHERE mp.membership_id=m.id AND mp.permission=$6
                    AND (mp.expires_at IS NULL OR mp.expires_at>clock_timestamp())))
     FOR UPDATE OF m`, [tenantId, session.principalId, challengeTokenDigest(actorToken), kind, realm, permission]);
  return result.rows[0]?.principal_id ?? null;
}
async function audit(pool: Pool, tenantId: string, actor: string | null, subject: string | null, action: string, outcome: 'allow' | 'deny', detail: string, membershipId: string | null = null, db: Pool | PoolClient = pool) {
  if (!UUID.test(tenantId)) return;
  await db.query(`INSERT INTO aos_authz.membership_change_event(tenant_id,membership_id,actor_principal_id,subject_principal_id,action,outcome,detail)
    SELECT $1,$2,$3,$4,$5,$6,$7 WHERE EXISTS (SELECT 1 FROM aos_authz.tenant WHERE id=$1)`,
  [tenantId, membershipId, actor, subject, action, outcome, detail.slice(0, 240)]);
}
async function roleIsSafe(pool: Pool, role: string, db: Pool | PoolClient = pool): Promise<boolean> {
  if (!ROLE.test(role)) return false;
  const result = await db.query<{ permission: string; sensitive: boolean }>('SELECT permission,sensitive FROM aos_authz.role_permission WHERE role=$1', [role]);
  if (!result.rowCount) return false;
  return result.rows.every((row) => !row.sensitive && !/^(admin\.|system\.|identity\.security\.|org\.membership\.(manage|role|permission|invite|approve)(\.|$))/.test(row.permission));
}

/** Create a 48-hour, email-bound single-use invitation. Sensitive roles require separate approval and are denied here. */
export async function inviteOrganizationMember(pool: Pool, input: InvitationInput): Promise<{ accepted: true; token?: string; expiresAt?: Date }> {
  const email = normalizeEmail(input.email);
  const token = newChallengeToken(); const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  return withTransaction(pool, async (client) => {
    let actor: string | null = null;
    try { actor = await actorCan(pool, input.actorToken, input.tenantId, 'org.membership.invite', client); } catch { /* audited deny */ }
    const safeRole = await roleIsSafe(pool, input.role, client);
    if (!actor || !safeRole || !['member', 'customer'].includes(input.realm) || (input.department?.length ?? 0) > 100) {
      await audit(pool, input.tenantId, actor, null, 'membership.invite', 'deny', 'not_authorized_or_sensitive_role', null, client); return { accepted: true };
    }
    const tenant = await client.query<{ kind: string }>("SELECT kind FROM aos_authz.tenant WHERE id=$1 AND status='active' FOR UPDATE", [input.tenantId]);
    if (tenant.rows[0]?.kind !== (input.realm === 'member' ? 'firm' : 'customer')) {
      await audit(pool, input.tenantId, actor, null, 'membership.invite', 'deny', 'realm_tenant_mismatch', null, client); return { accepted: true };
    }
    await client.query(`INSERT INTO aos_authz.membership_invitation(tenant_id,realm,email_digest,token_digest,requested_role,department,invited_by,expires_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [input.tenantId, input.realm, contactLookupDigest(email), challengeTokenDigest(token), input.role, input.department?.trim() || null, actor, expiresAt]);
    await audit(pool, input.tenantId, actor, null, 'membership.invite', 'allow', 'invitation_created', null, client);
    return { accepted: true, token, expiresAt };
  });
}

/** Accept only when a live verified address matches the one-use invitation and inviter still has authority. */
export async function acceptOrganizationInvitation(pool: Pool, input: { token: string; email: string }): Promise<boolean> {
  let tokenDigest: string; let emailDigest: string;
  try { tokenDigest = challengeTokenDigest(input.token); emailDigest = contactLookupDigest(normalizeEmail(input.email)); } catch { return false; }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query<{ id: string; tenant_id: string; realm: MemberRealm; requested_role: string; department: string | null; invited_by: string; expires_at: Date }>(
      `SELECT id,tenant_id,realm,requested_role,department,invited_by,expires_at FROM aos_authz.membership_invitation
       WHERE token_digest=$1 AND email_digest=$2 AND status='pending' FOR UPDATE`, [tokenDigest, emailDigest]);
    if (found.rowCount !== 1) { await client.query('ROLLBACK'); return false; }
    const invitation = found.rows[0]!;
    if (invitation.expires_at.getTime() <= Date.now()) {
      await client.query("UPDATE aos_authz.membership_invitation SET status='expired' WHERE id=$1", [invitation.id]);
      await client.query(`INSERT INTO aos_authz.membership_change_event(tenant_id,actor_principal_id,action,outcome,detail)
        VALUES ($1,$2,'membership.invitation.expire','deny','expired_invitation_rejected')`, [invitation.tenant_id, invitation.invited_by]);
      await client.query('COMMIT'); return false;
    }
    const identity = await client.query<{ principal_id: string }>(
      `SELECT p.id AS principal_id FROM aos_identity.principal p JOIN aos_identity.contact c ON c.principal_id=p.id AND c.realm=p.realm
       WHERE p.realm=$1 AND p.status='active' AND c.kind='email' AND c.status='verified' AND c.lookup_digest=$2 LIMIT 1 FOR UPDATE OF p`, [invitation.realm, emailDigest]);
    if (identity.rowCount !== 1) { await client.query('ROLLBACK'); return false; }
    const inviter = await client.query(`SELECT 1 FROM aos_authz.membership m JOIN aos_authz.tenant t ON t.id=m.tenant_id
      WHERE m.tenant_id=$1 AND m.principal_id=$2 AND m.status='active' AND t.status='active'
       AND EXISTS (SELECT 1 FROM aos_authz.membership_role mr JOIN aos_authz.role_permission rp ON rp.role=mr.role
        WHERE mr.membership_id=m.id AND rp.permission='org.membership.invite' AND NOT rp.sensitive AND (mr.expires_at IS NULL OR mr.expires_at>clock_timestamp())) FOR UPDATE OF m`, [invitation.tenant_id, invitation.invited_by]);
    const role = await client.query('SELECT 1 FROM aos_authz.role_permission WHERE role=$1', [invitation.requested_role]);
    const sensitive = await client.query('SELECT 1 FROM aos_authz.role_permission WHERE role=$1 AND sensitive LIMIT 1', [invitation.requested_role]);
    if (inviter.rowCount !== 1 || role.rowCount === 0 || (sensitive.rowCount ?? 0) > 0) { await client.query('ROLLBACK'); return false; }
    const membership = await client.query<{ id: string }>(`INSERT INTO aos_authz.membership(tenant_id,principal_id,realm,status,department)
      VALUES ($1,$2,$3,'active',$4) RETURNING id`, [invitation.tenant_id, identity.rows[0]!.principal_id, invitation.realm, invitation.department]);
    await client.query('INSERT INTO aos_authz.membership_role(membership_id,role,granted_by) VALUES ($1,$2,$3)', [membership.rows[0]!.id, invitation.requested_role, invitation.invited_by]);
    await client.query("UPDATE aos_authz.membership_invitation SET status='accepted',accepted_by=$2,accepted_at=clock_timestamp() WHERE id=$1", [invitation.id, identity.rows[0]!.principal_id]);
    await client.query(`INSERT INTO aos_authz.membership_change_event(tenant_id,membership_id,actor_principal_id,subject_principal_id,action,outcome,detail)
      VALUES ($1,$2,$3,$3,'membership.invitation.accept','allow','verified_contact_invitation_accepted')`, [invitation.tenant_id, membership.rows[0]!.id, identity.rows[0]!.principal_id]);
    await client.query('COMMIT'); return true;
  } catch (error) { await safeRollback(client); throw error; }
  finally { client.release(); }
}

export async function cancelOrganizationInvitation(pool: Pool, input: { actorToken: string; tenantId: string; invitationId: string }): Promise<boolean> {
  return withTransaction(pool, async (client) => {
    const actor = await actorCan(pool, input.actorToken, input.tenantId, 'org.membership.manage', client);
    if (!actor || !UUID.test(input.invitationId)) { await audit(pool, input.tenantId, actor, null, 'membership.invitation.cancel', 'deny', 'not_authorized', null, client); return false; }
    const result = await client.query(`UPDATE aos_authz.membership_invitation SET status='cancelled',cancelled_at=clock_timestamp()
      WHERE id=$1 AND tenant_id=$2 AND status='pending' RETURNING id`, [input.invitationId, input.tenantId]);
    await audit(pool, input.tenantId, actor, null, 'membership.invitation.cancel', result.rowCount ? 'allow' : 'deny', result.rowCount ? 'cancelled' : 'not_pending_or_not_found', null, client);
    return result.rowCount === 1;
  });
}

export async function changeOrganizationMembership(pool: Pool, input: { actorToken: string; tenantId: string; membershipId: string; status: 'suspended' | 'revoked' }): Promise<boolean> {
  return withTransaction(pool, async (client) => {
    const actor = await actorCan(pool, input.actorToken, input.tenantId, 'org.membership.manage', client);
    if (!actor || !UUID.test(input.membershipId)) { await audit(pool, input.tenantId, actor, null, `membership.${input.status}`, 'deny', 'not_authorized', null, client); return false; }
    const result = await client.query<{ principal_id: string }>(`UPDATE aos_authz.membership SET status=$3,security_epoch=security_epoch+1
      WHERE id=$1 AND tenant_id=$2 AND principal_id<>$4 AND status='active' RETURNING principal_id`, [input.membershipId, input.tenantId, input.status, actor]);
    await audit(pool, input.tenantId, actor, result.rows[0]?.principal_id ?? null, `membership.${input.status}`, result.rowCount ? 'allow' : 'deny', result.rowCount ? 'status_changed' : 'not_found_or_self', result.rowCount ? input.membershipId : null, client);
    return result.rowCount === 1;
  });
}

export async function assignOrganizationRole(pool: Pool, input: { actorToken: string; tenantId: string; membershipId: string; role: string }): Promise<boolean> {
  return withTransaction(pool, async (client) => {
    const actor = await actorCan(pool, input.actorToken, input.tenantId, 'org.membership.role.assign', client);
    const safe = await roleIsSafe(pool, input.role, client);
    if (!actor || !safe || !UUID.test(input.membershipId)) { await audit(pool, input.tenantId, actor, null, 'membership.role.assign', 'deny', 'not_authorized_or_sensitive_role', null, client); return false; }
    const target = await client.query<{ principal_id: string }>("SELECT principal_id FROM aos_authz.membership WHERE id=$1 AND tenant_id=$2 AND status='active' FOR UPDATE", [input.membershipId, input.tenantId]);
    if (!target.rowCount || target.rows[0]!.principal_id === actor) { await audit(pool, input.tenantId, actor, target.rows[0]?.principal_id ?? null, 'membership.role.assign', 'deny', 'not_found_or_self', null, client); return false; }
    const result = await client.query('INSERT INTO aos_authz.membership_role(membership_id,role,granted_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING role', [input.membershipId, input.role, actor]);
    await audit(pool, input.tenantId, actor, target.rows[0]!.principal_id, 'membership.role.assign', result.rowCount ? 'allow' : 'deny', result.rowCount ? 'non_sensitive_role_assigned' : 'role_already_assigned', input.membershipId, client);
    return result.rowCount === 1;
  });
}

export async function revokeOrganizationRole(pool: Pool, input: { actorToken: string; tenantId: string; membershipId: string; role: string }): Promise<boolean> {
  return withTransaction(pool, async (client) => {
    const actor = await actorCan(pool, input.actorToken, input.tenantId, 'org.membership.role.assign', client);
    if (!actor || !UUID.test(input.membershipId) || !ROLE.test(input.role)) { await audit(pool, input.tenantId, actor, null, 'membership.role.revoke', 'deny', 'not_authorized', null, client); return false; }
    const target = await client.query<{ principal_id: string }>("SELECT principal_id FROM aos_authz.membership WHERE id=$1 AND tenant_id=$2 AND status='active' FOR UPDATE", [input.membershipId, input.tenantId]);
    if (!target.rowCount || target.rows[0]!.principal_id === actor) { await audit(pool, input.tenantId, actor, target.rows[0]?.principal_id ?? null, 'membership.role.revoke', 'deny', 'not_found_or_self', null, client); return false; }
    const result = await client.query('DELETE FROM aos_authz.membership_role WHERE membership_id=$1 AND role=$2 RETURNING role', [input.membershipId, input.role]);
    await audit(pool, input.tenantId, actor, target.rows[0]!.principal_id, 'membership.role.revoke', result.rowCount ? 'allow' : 'deny', result.rowCount ? 'role_revoked' : 'role_missing', input.membershipId, client);
    return result.rowCount === 1;
  });
}

export async function assignOrganizationPermission(pool: Pool, input: { actorToken: string; tenantId: string; membershipId: string; permission: string; expiresAt?: Date }): Promise<boolean> {
  return withTransaction(pool, async (client) => {
    const actor = await actorCan(pool, input.actorToken, input.tenantId, 'org.membership.permission.assign', client);
    const mapped = await client.query('SELECT 1 FROM aos_authz.role_permission WHERE permission=$1 AND sensitive=false LIMIT 1', [input.permission]);
    const elevated = /^(admin\.|system\.|identity\.security\.|org\.membership\.(manage|role|permission|invite|approve)(\.|$))/.test(input.permission);
    if (!actor || !mapped.rowCount || !UUID.test(input.membershipId) || !/^[a-z][a-z0-9_.-]{1,100}$/.test(input.permission) || elevated) {
      await audit(pool, input.tenantId, actor, null, 'membership.permission.assign', 'deny', 'not_authorized_or_sensitive_permission', null, client); return false;
    }
    const target = await client.query<{ principal_id: string }>("SELECT principal_id FROM aos_authz.membership WHERE id=$1 AND tenant_id=$2 AND status='active' FOR UPDATE", [input.membershipId, input.tenantId]);
    if (!target.rowCount || target.rows[0]!.principal_id === actor) { await audit(pool, input.tenantId, actor, target.rows[0]?.principal_id ?? null, 'membership.permission.assign', 'deny', 'not_found_or_self', null, client); return false; }
    const result = await client.query(`INSERT INTO aos_authz.membership_permission(membership_id,permission,granted_by,expires_at) VALUES ($1,$2,$3,$4)
      ON CONFLICT(membership_id,permission) DO UPDATE SET granted_by=EXCLUDED.granted_by,granted_at=clock_timestamp(),expires_at=EXCLUDED.expires_at RETURNING permission`, [input.membershipId, input.permission, actor, input.expiresAt ?? null]);
    await audit(pool, input.tenantId, actor, target.rows[0]!.principal_id, 'membership.permission.assign', 'allow', 'permission_assigned', input.membershipId, client);
    return result.rowCount === 1;
  });
}

export async function revokeOrganizationPermission(pool: Pool, input: { actorToken: string; tenantId: string; membershipId: string; permission: string }): Promise<boolean> {
  return withTransaction(pool, async (client) => {
    const actor = await actorCan(pool, input.actorToken, input.tenantId, 'org.membership.permission.assign', client);
    if (!actor || !UUID.test(input.membershipId) || !/^[a-z][a-z0-9_.-]{1,100}$/.test(input.permission)) { await audit(pool, input.tenantId, actor, null, 'membership.permission.revoke', 'deny', 'not_authorized', null, client); return false; }
    const target = await client.query<{ principal_id: string }>("SELECT principal_id FROM aos_authz.membership WHERE id=$1 AND tenant_id=$2 AND status='active' FOR UPDATE", [input.membershipId, input.tenantId]);
    if (!target.rowCount || target.rows[0]!.principal_id === actor) { await audit(pool, input.tenantId, actor, target.rows[0]?.principal_id ?? null, 'membership.permission.revoke', 'deny', 'not_found_or_self', null, client); return false; }
    const result = await client.query('DELETE FROM aos_authz.membership_permission WHERE membership_id=$1 AND permission=$2 RETURNING permission', [input.membershipId, input.permission]);
    await audit(pool, input.tenantId, actor, target.rows[0]!.principal_id, 'membership.permission.revoke', result.rowCount ? 'allow' : 'deny', result.rowCount ? 'permission_revoked' : 'permission_missing', input.membershipId, client);
    return result.rowCount === 1;
  });
}

async function withTransaction<T>(pool: Pool, operation: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try { await client.query('BEGIN'); const result = await operation(client); await client.query('COMMIT'); return result; }
  catch (error) { await safeRollback(client); throw error; }
  finally { client.release(); }
}

async function safeRollback(client: PoolClient): Promise<void> { try { await client.query('ROLLBACK'); } catch { /* preserve original */ } }

async function privilegedActor(pool: Pool, token: string, realm: 'admin' | 'system', capability: string, db: Pool | PoolClient = pool): Promise<string | null> {
  const session = await resolveSession(pool, { token, realm });
  if (!session) return null;
  const result = await db.query<{ principal_id: string }>(
    `SELECT p.id AS principal_id FROM aos_identity.session s JOIN aos_identity.principal p ON p.id=s.principal_id AND p.realm=s.audience
     JOIN aos_authz.privileged_authority a ON a.principal_id=p.id AND a.realm=p.realm
     WHERE s.token_digest=$1 AND s.audience=$2 AND s.principal_epoch=p.security_epoch AND p.status='active'
       AND s.revoked_at IS NULL AND s.idle_expires_at>clock_timestamp() AND s.absolute_expires_at>clock_timestamp()
       AND a.permission=$3 AND a.status='active' AND (a.expires_at IS NULL OR a.expires_at>clock_timestamp())
       AND (($2='admin' AND s.assurance IN ('mfa','phishing-resistant')) OR ($2='system' AND s.assurance='phishing-resistant'))`,
    [challengeTokenDigest(token), realm, capability]);
  return result.rows[0]?.principal_id ?? null;
}

/** Request authority for an already independently-issued identity; this service never creates privileged principals. */
export async function requestPrivilegedAppointment(pool: Pool, input: { actorToken: string; principalId: string; realm: 'admin' | 'system'; permission: string; reason: string }): Promise<string | null> {
  if (!UUID.test(input.principalId) || input.reason.trim().length < 10 || input.reason.length > 500 || !/^(admin|system)\.[a-z][a-z0-9_.-]{1,100}$/.test(input.permission) || !input.permission.startsWith(`${input.realm}.`)) return null;
  return withTransaction(pool, async (client) => {
    const actor = await privilegedActor(pool, input.actorToken, input.realm, `${input.realm}.authority.appoint`, client);
    if (!actor || actor === input.principalId) {
      await client.query(`INSERT INTO aos_authz.decision_audit(principal_id,realm,action,decision,reason) VALUES ($1,$2,'authority.appointment.request','deny','unauthorized_or_self_appointment')`, [actor, input.realm]);
      return null;
    }
    const target = await client.query("SELECT 1 FROM aos_identity.principal WHERE id=$1 AND realm=$2 AND status='active' FOR UPDATE", [input.principalId, input.realm]);
    if (!target.rowCount) {
      await client.query(`INSERT INTO aos_authz.decision_audit(principal_id,realm,action,decision,reason) VALUES ($1,$2,'authority.appointment.request','deny','target_not_active')`, [actor, input.realm]);
      return null;
    }
    const request = await client.query<{ id: string }>(`INSERT INTO aos_authz.authority_appointment(principal_id,realm,permission,requested_by,reason)
      VALUES ($1,$2,$3,$4,$5) RETURNING id`, [input.principalId, input.realm, input.permission, actor, input.reason.trim()]);
    await client.query(`INSERT INTO aos_authz.decision_audit(principal_id,realm,action,decision,reason) VALUES ($1,$2,'authority.appointment.request','allow','independent_appointment_requested')`, [actor, input.realm]);
    return request.rows[0]!.id;
  });
}

/** ADMIN requires a distinct second approver; SYSTEM requires two distinct SYSTEM guardians. */
export async function approvePrivilegedAppointment(pool: Pool, input: { actorToken: string; appointmentId: string }): Promise<boolean> {
  if (!UUID.test(input.appointmentId)) return false;
  const find = await pool.query<{ realm: 'admin' | 'system' }>("SELECT realm FROM aos_authz.authority_appointment WHERE id=$1 AND status='pending'", [input.appointmentId]);
  if (!find.rowCount) return false;
  const realm = find.rows[0]!.realm;
  return withTransaction(pool, async (client) => {
    const actor = await privilegedActor(pool, input.actorToken, realm, `${realm}.authority.approve`, client);
    const appointment = await client.query<{ principal_id: string; requested_by: string; status: string; permission: string }>(
      'SELECT principal_id,requested_by,status,permission FROM aos_authz.authority_appointment WHERE id=$1 AND realm=$2 FOR UPDATE', [input.appointmentId, realm]);
    const row = appointment.rows[0];
    if (!actor || !row || row.status !== 'pending' || actor === row.principal_id || actor === row.requested_by) {
      await client.query(`INSERT INTO aos_authz.decision_audit(principal_id,realm,action,decision,reason) VALUES ($1,$2,'authority.appointment.approve','deny','not_authorized_or_not_independent')`, [actor, realm]);
      return false;
    }
    const target = await client.query("SELECT 1 FROM aos_identity.principal WHERE id=$1 AND realm=$2 AND status='active' FOR UPDATE", [row.principal_id, realm]);
    if (!target.rowCount) return false;
    await client.query('INSERT INTO aos_authz.authority_approval(appointment_id,approver_principal_id) VALUES ($1,$2)', [input.appointmentId, actor]);
    const approvals = await client.query<{ count: string }>('SELECT count(*)::text AS count FROM aos_authz.authority_approval WHERE appointment_id=$1', [input.appointmentId]);
    const required = realm === 'system' ? 2 : 1;
    if (Number(approvals.rows[0]!.count) >= required) {
      await client.query(`INSERT INTO aos_authz.privileged_authority(principal_id,realm,permission,granted_by) VALUES ($1,$2,$3,$4)
        ON CONFLICT(principal_id,realm,permission) DO UPDATE SET status='active',granted_by=EXCLUDED.granted_by,granted_at=clock_timestamp(),expires_at=NULL`, [row.principal_id, realm, row.permission, actor]);
      await client.query("UPDATE aos_authz.authority_appointment SET status='approved',decided_by=$2,decided_at=clock_timestamp() WHERE id=$1", [input.appointmentId, actor]);
    }
    await client.query(`INSERT INTO aos_authz.decision_audit(principal_id,realm,action,decision,reason) VALUES ($1,$2,'authority.appointment.approve','allow',$3)`, [actor, realm, Number(approvals.rows[0]!.count) >= required ? 'appointment_quorum_met' : 'approval_recorded_waiting_for_quorum']);
    return true;
  });
}

export async function revokePrivilegedAuthority(pool: Pool, input: { actorToken: string; principalId: string; realm: 'admin' | 'system'; permission: string }): Promise<boolean> {
  if (!UUID.test(input.principalId) || !input.permission.startsWith(`${input.realm}.`)) return false;
  return withTransaction(pool, async (client) => {
    const actor = await privilegedActor(pool, input.actorToken, input.realm, `${input.realm}.authority.revoke`, client);
    if (!actor) {
      await client.query(`INSERT INTO aos_authz.decision_audit(principal_id,realm,action,decision,reason) VALUES (NULL,$1,'authority.revoke','deny','unauthorized')`, [input.realm]);
      return false;
    }
    const revoked = await client.query(`UPDATE aos_authz.privileged_authority SET status='revoked'
      WHERE principal_id=$1 AND realm=$2 AND permission=$3 AND status='active' RETURNING principal_id`, [input.principalId, input.realm, input.permission]);
    if (revoked.rowCount) await client.query("UPDATE aos_authz.authority_appointment SET status='revoked',decided_by=$2,decided_at=clock_timestamp() WHERE principal_id=$1 AND realm=$3 AND permission=$4 AND status='approved'", [input.principalId, actor, input.realm, input.permission]);
    await client.query(`INSERT INTO aos_authz.decision_audit(principal_id,realm,action,decision,reason) VALUES ($1,$2,'authority.revoke',$3,$4)`, [actor, input.realm, revoked.rowCount ? 'allow' : 'deny', revoked.rowCount ? 'authority_revoked' : 'authority_not_active']);
    return revoked.rowCount === 1;
  });
}
