import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { Client, Pool } from 'pg';
import { challengeTokenDigest, contactLookupDigest, newChallengeToken } from '../../packages/identity/src/index';
import { authorizeResource } from '../../packages/identity/src/authorization';
import { acceptOrganizationInvitation, approvePrivilegedAppointment, assignOrganizationPermission, assignOrganizationRole, cancelOrganizationInvitation, changeOrganizationMembership, inviteOrganizationMember, requestPrivilegedAppointment, revokeOrganizationPermission, revokeOrganizationRole, revokePrivilegedAuthority } from '../../packages/identity/src/governance';
const url = process.env.DATABASE_URL;
const client = url ? new Client({ connectionString: url, application_name: 'aviation-os-authz-test' }) : undefined;
if (client) await client.connect();
afterAll(async () => { await client?.end(); });
describe('PostgreSQL tenant authorization', () => {
  it.skipIf(!client)('enforces realm, live session, membership, permission, tenant and ownership boundaries and audits decisions', async () => {
    const pool = new Pool({ connectionString: url, max: 8 });
    const fixtures: { principal: string; realm: string; token: string }[] = [];
    const tenants: string[] = [];
    try {
      const identity = async (realm: string, assurance = 'password') => {
        const principal = await pool.query<{ id: string; security_epoch: string }>("insert into aos_identity.principal(realm,status) values ($1,'active') returning id,security_epoch", [realm]);
        const token = newChallengeToken();
        await pool.query(`insert into aos_identity.session(principal_id,token_digest,audience,principal_epoch,assurance,authenticated_at,idle_expires_at,absolute_expires_at)
          values ($1,$2,$3,$4,$5,clock_timestamp(),clock_timestamp()+interval '20 minutes',clock_timestamp()+interval '4 hours')`, [principal.rows[0]!.id, challengeTokenDigest(token), realm, principal.rows[0]!.security_epoch, assurance]);
        fixtures.push({ principal: principal.rows[0]!.id, realm, token });
        return { id: principal.rows[0]!.id, token };
      };
      const tenant = async (kind: 'firm' | 'customer') => {
        const row = await pool.query<{ id: string }>('insert into aos_authz.tenant(kind) values ($1) returning id', [kind]);
        tenants.push(row.rows[0]!.id); return row.rows[0]!.id;
      };
      const member = async (principalId: string, realm: 'member' | 'customer', tenantId: string, role: string) => {
        const row = await pool.query<{ id: string }>('insert into aos_authz.membership(tenant_id,principal_id,realm) values ($1,$2,$3) returning id', [tenantId, principalId, realm]);
        await pool.query('insert into aos_authz.membership_role(membership_id,role,granted_by) values ($1,$2,$3)', [row.rows[0]!.id, role, randomUUID()]);
        return row.rows[0]!.id;
      };
      const firmA = await tenant('firm'); const firmB = await tenant('firm'); const customerTenant = await tenant('customer');
      const firmUser = await identity('member'); const firmBUser = await identity('member'); const worker = await identity('member'); const customer = await identity('customer'); const otherCustomer = await identity('customer');
      const admin = await identity('admin'); const adminMfa = await identity('admin', 'mfa');
      const system = await identity('system', 'phishing-resistant'); const systemMfa = await identity('system', 'mfa');
      const firmMembership = await member(firmUser.id, 'member', firmA, 'firm_reader');
      await member(firmBUser.id, 'member', firmB, 'firm_reader');
      const workerMembership = await member(worker.id, 'member', firmA, 'worker_reader');
      const customerMembership = await member(customer.id, 'customer', customerTenant, 'customer_reader');
      const otherCustomerMembership = await member(otherCustomer.id, 'customer', customerTenant, 'customer_reader');
      await pool.query("insert into aos_authz.role_permission(role,permission) values ('firm_reader','firm.resource.read'),('worker_reader','worker.resource.read'),('customer_reader','customer.resource.read')");
      const firmResource = await pool.query<{ id: string }>('insert into aos_authz.resource(tenant_id,kind) values ($1,$2) returning id', [firmA, 'document']);
      const customerResource = await pool.query<{ id: string }>('insert into aos_authz.resource(tenant_id,kind,owner_principal_id) values ($1,$2,$3) returning id', [customerTenant, 'booking', customer.id]);
      const otherCustomerResource = await pool.query<{ id: string }>('insert into aos_authz.resource(tenant_id,kind,owner_principal_id) values ($1,$2,$3) returning id', [customerTenant, 'booking', otherCustomer.id]);
      const systemResource = await pool.query<{ id: string }>('insert into aos_authz.resource(tenant_id,kind) values ($1,$2) returning id', [firmA, 'control']);
      const allow = await authorizeResource(pool, { token: firmUser.token, portal: 'firm', resourceId: firmResource.rows[0]!.id, permission: 'firm.resource.read' });
      expect(allow).toMatchObject({ allowed: true, tenantId: firmA });
      expect((await authorizeResource(pool, { token: firmUser.token, portal: 'firm', resourceId: firmResource.rows[0]!.id, permission: 'firm.resource.delete' })).allowed).toBe(false);
      expect((await authorizeResource(pool, { token: firmBUser.token, portal: 'firm', resourceId: firmResource.rows[0]!.id, permission: 'firm.resource.read' })).allowed).toBe(false);
      expect((await authorizeResource(pool, { token: worker.token, portal: 'worker', resourceId: firmResource.rows[0]!.id, permission: 'worker.resource.read' })).allowed).toBe(true);
      expect((await authorizeResource(pool, { token: worker.token, portal: 'firm', resourceId: firmResource.rows[0]!.id, permission: 'firm.resource.read' })).allowed).toBe(false);
      expect((await authorizeResource(pool, { token: customer.token, portal: 'customer', resourceId: customerResource.rows[0]!.id, permission: 'customer.resource.read' })).allowed).toBe(true);
      expect((await authorizeResource(pool, { token: customer.token, portal: 'customer', resourceId: firmResource.rows[0]!.id, permission: 'customer.resource.read' })).allowed).toBe(false);
      expect((await authorizeResource(pool, { token: customer.token, portal: 'customer', resourceId: otherCustomerResource.rows[0]!.id, permission: 'customer.resource.read' })).reason).toBe('not_owner');
      expect((await authorizeResource(pool, { token: admin.token, portal: 'admin', resourceId: systemResource.rows[0]!.id, permission: 'admin.resource.delete' })).allowed).toBe(false);
      await pool.query('update aos_authz.membership set status=\'revoked\' where id=$1', [workerMembership]);
      expect((await authorizeResource(pool, { token: worker.token, portal: 'worker', resourceId: firmResource.rows[0]!.id, permission: 'worker.resource.read' })).allowed).toBe(false);
      await pool.query("insert into aos_authz.privileged_authority(principal_id,realm,permission,granted_by) values ($1,'admin','admin.resource.read',$2),($3,'admin','admin.resource.read',$2)", [admin.id, randomUUID(), adminMfa.id]);
      await pool.query("insert into aos_authz.privileged_authority(principal_id,realm,permission,granted_by) values ($1,'system','system.resource.read',$2),($3,'system','system.resource.read',$2)", [system.id, randomUUID(), systemMfa.id]);
      expect((await authorizeResource(pool, { token: admin.token, portal: 'admin', resourceId: systemResource.rows[0]!.id, permission: 'admin.resource.read' })).allowed).toBe(false);
      expect((await authorizeResource(pool, { token: adminMfa.token, portal: 'admin', resourceId: systemResource.rows[0]!.id, permission: 'admin.resource.read' })).allowed).toBe(true);
      expect((await authorizeResource(pool, { token: admin.token, portal: 'system', resourceId: systemResource.rows[0]!.id, permission: 'system.resource.read' })).allowed).toBe(false);
      expect((await authorizeResource(pool, { token: systemMfa.token, portal: 'system', resourceId: systemResource.rows[0]!.id, permission: 'system.resource.read' })).allowed).toBe(false);
      expect((await authorizeResource(pool, { token: system.token, portal: 'system', resourceId: systemResource.rows[0]!.id, permission: 'system.resource.read' })).allowed).toBe(true);
      const appointor = await identity('admin', 'mfa'); const approver = await identity('admin', 'mfa'); const targetAdmin = await identity('admin', 'mfa');
      await pool.query("insert into aos_authz.privileged_authority(principal_id,realm,permission,granted_by) values ($1,'admin','admin.authority.appoint',$2),($1,'admin','admin.authority.approve',$2),($1,'admin','admin.authority.revoke',$2),($3,'admin','admin.authority.approve',$2)", [appointor.id, randomUUID(), approver.id]);
      expect(await requestPrivilegedAppointment(pool, { actorToken: admin.token, principalId: targetAdmin.id, realm: 'admin', permission: 'admin.resource.audit', reason: 'Cross realm role escalation test' })).toBeNull();
      expect(await requestPrivilegedAppointment(pool, { actorToken: appointor.token, principalId: appointor.id, realm: 'admin', permission: 'admin.resource.audit', reason: 'Attempt self appointment test' })).toBeNull();
      const appointment = await requestPrivilegedAppointment(pool, { actorToken: appointor.token, principalId: targetAdmin.id, realm: 'admin', permission: 'admin.resource.audit', reason: 'Grant independently reviewed audit capability' });
      expect(appointment).toBeTruthy();
      expect(await approvePrivilegedAppointment(pool, { actorToken: appointor.token, appointmentId: appointment! })).toBe(false);
      expect(await approvePrivilegedAppointment(pool, { actorToken: approver.token, appointmentId: appointment! })).toBe(true);
      expect((await authorizeResource(pool, { token: targetAdmin.token, portal: 'admin', resourceId: systemResource.rows[0]!.id, permission: 'admin.resource.audit' })).allowed).toBe(true);
      expect(await revokePrivilegedAuthority(pool, { actorToken: appointor.token, principalId: targetAdmin.id, realm: 'admin', permission: 'admin.resource.audit' })).toBe(true);
      expect((await authorizeResource(pool, { token: targetAdmin.token, portal: 'admin', resourceId: systemResource.rows[0]!.id, permission: 'admin.resource.audit' })).allowed).toBe(false);
      const systemApproverOne = await identity('system', 'phishing-resistant'); const systemApproverTwo = await identity('system', 'phishing-resistant'); const targetSystem = await identity('system', 'phishing-resistant');
      await pool.query("insert into aos_authz.privileged_authority(principal_id,realm,permission,granted_by) values ($1,'system','system.authority.appoint',$2),($1,'system','system.authority.revoke',$2),($3,'system','system.authority.approve',$2),($4,'system','system.authority.approve',$2)", [system.id, randomUUID(), systemApproverOne.id, systemApproverTwo.id]);
      const systemAppointment = await requestPrivilegedAppointment(pool, { actorToken: system.token, principalId: targetSystem.id, realm: 'system', permission: 'system.resource.audit', reason: 'Independent guardian quorum appointment test' });
      expect(systemAppointment).toBeTruthy();
      expect(await approvePrivilegedAppointment(pool, { actorToken: adminMfa.token, appointmentId: systemAppointment! })).toBe(false);
      expect(await approvePrivilegedAppointment(pool, { actorToken: systemApproverOne.token, appointmentId: systemAppointment! })).toBe(true);
      expect((await authorizeResource(pool, { token: targetSystem.token, portal: 'system', resourceId: systemResource.rows[0]!.id, permission: 'system.resource.audit' })).allowed).toBe(false);
      expect(await approvePrivilegedAppointment(pool, { actorToken: systemApproverTwo.token, appointmentId: systemAppointment! })).toBe(true);
      expect((await authorizeResource(pool, { token: targetSystem.token, portal: 'system', resourceId: systemResource.rows[0]!.id, permission: 'system.resource.audit' })).allowed).toBe(true);
      expect(await revokePrivilegedAuthority(pool, { actorToken: system.token, principalId: targetSystem.id, realm: 'system', permission: 'system.resource.audit' })).toBe(true);
      expect((await authorizeResource(pool, { token: targetSystem.token, portal: 'system', resourceId: systemResource.rows[0]!.id, permission: 'system.resource.audit' })).allowed).toBe(false);
      await pool.query("update aos_identity.session set revoked_at=clock_timestamp() where token_digest=$1", [challengeTokenDigest(firmUser.token)]);
      expect((await authorizeResource(pool, { token: firmUser.token, portal: 'firm', resourceId: firmResource.rows[0]!.id, permission: 'firm.resource.read' })).reason).toBe('no_valid_session');
      const audited = await pool.query<{ count: string }>('select count(*)::text as count from aos_authz.decision_audit where principal_id=$1', [firmUser.id]);
      expect(Number(audited.rows[0]!.count)).toBeGreaterThanOrEqual(2);
      void firmMembership; void workerMembership; void customerMembership; void otherCustomerMembership;
    } finally {
      const ids = fixtures.map((f) => f.principal);
      if (ids.length) {
        await pool.query('delete from aos_authz.decision_audit where principal_id=any($1::uuid[])', [ids]);
        await pool.query('delete from aos_authz.resource where tenant_id=any($1::uuid[])', [tenants]);
        await pool.query('delete from aos_authz.membership_role where membership_id in (select id from aos_authz.membership where principal_id=any($1::uuid[]))', [ids]);
        await pool.query('delete from aos_authz.membership where principal_id=any($1::uuid[])', [ids]);
        await pool.query('delete from aos_authz.authority_approval where appointment_id in (select id from aos_authz.authority_appointment where principal_id=any($1::uuid[]) or requested_by=any($1::uuid[]))', [ids]);
        await pool.query('delete from aos_authz.authority_appointment where principal_id=any($1::uuid[]) or requested_by=any($1::uuid[])', [ids]);
        await pool.query('delete from aos_authz.privileged_authority where principal_id=any($1::uuid[])', [ids]);
        await pool.query('delete from aos_identity.session where principal_id=any($1::uuid[])', [ids]);
        await pool.query('delete from aos_identity.principal where id=any($1::uuid[])', [ids]);
      }
      if (tenants.length) await pool.query('delete from aos_authz.tenant where id=any($1::uuid[])', [tenants]);
      await pool.end();
    }
  });

  it.skipIf(!client)('provisions verified one-use memberships and denies cross-tenant or unauthorized lifecycle changes', async () => {
    process.env.CONTACT_LOOKUP_KEY ??= Buffer.alloc(32, 9).toString('base64');
    const pool = new Pool({ connectionString: url, max: 8 });
    const ids: string[] = []; const tenants: string[] = [];
    try {
      const createIdentity = async () => {
        const p = await pool.query<{ id: string; security_epoch: string }>("insert into aos_identity.principal(realm,status) values ('member','active') returning id,security_epoch");
        ids.push(p.rows[0]!.id); const token = newChallengeToken();
        await pool.query(`insert into aos_identity.session(principal_id,token_digest,audience,principal_epoch,assurance,authenticated_at,idle_expires_at,absolute_expires_at)
          values ($1,$2,'member',$3,'password',clock_timestamp(),clock_timestamp()+interval '20 minutes',clock_timestamp()+interval '4 hours')`, [p.rows[0]!.id, challengeTokenDigest(token), p.rows[0]!.security_epoch]);
        return { id: p.rows[0]!.id, token };
      };
      const manager = await createIdentity(); const subject = await createIdentity();
      const t = await pool.query<{ id: string }>("insert into aos_authz.tenant(kind) values ('firm') returning id"); const tenantId = t.rows[0]!.id; tenants.push(tenantId);
      const other = await pool.query<{ id: string }>("insert into aos_authz.tenant(kind) values ('firm') returning id"); tenants.push(other.rows[0]!.id);
      const managerMembership = await pool.query<{ id: string }>("insert into aos_authz.membership(tenant_id,principal_id,realm) values ($1,$2,'member') returning id", [tenantId, manager.id]);
      await pool.query("insert into aos_authz.membership_role(membership_id,role,granted_by) values ($1,'membership_admin',$2)", [managerMembership.rows[0]!.id, manager.id]);
      await pool.query(`insert into aos_authz.role_permission(role,permission,sensitive) values
        ('membership_admin','org.membership.invite',false),('membership_admin','org.membership.manage',false),
        ('membership_admin','org.membership.role.assign',false),('membership_admin','org.membership.permission.assign',false),
        ('worker_reader','worker.resource.read',false),('elevated_admin','admin.resource.read',true) ON CONFLICT DO NOTHING`);
      const email = `invite-${randomUUID()}@example.test`;
      await pool.query(`insert into aos_identity.contact(principal_id,realm,kind,encrypted_value,encryption_key_version,lookup_digest,verified_at,status)
        values ($1,'member','email',$2,'test-v1',$3,clock_timestamp(),'verified')`, [subject.id, Buffer.from('synthetic'), contactLookupDigest(email)]);
      const invitation = await inviteOrganizationMember(pool, { actorToken: manager.token, tenantId, realm: 'member', email, role: 'worker_reader', department: 'Line Maintenance' });
      expect(invitation).toMatchObject({ accepted: true, token: expect.any(String) });
      const inviteRow = await pool.query<{ id: string }>('select id from aos_authz.membership_invitation where token_digest=$1', [challengeTokenDigest(invitation.token!)]);
      expect(await cancelOrganizationInvitation(pool, { actorToken: manager.token, tenantId: other.rows[0]!.id, invitationId: inviteRow.rows[0]!.id })).toBe(false);
      const cancellation = await inviteOrganizationMember(pool, { actorToken: manager.token, tenantId, realm: 'member', email: `cancel-${randomUUID()}@example.test`, role: 'worker_reader' });
      const cancellationRow = await pool.query<{ id: string }>('select id from aos_authz.membership_invitation where token_digest=$1', [challengeTokenDigest(cancellation.token!)]);
      expect(await cancelOrganizationInvitation(pool, { actorToken: manager.token, tenantId, invitationId: cancellationRow.rows[0]!.id })).toBe(true);
      expect(await acceptOrganizationInvitation(pool, { token: invitation.token!, email })).toBe(true);
      expect(await acceptOrganizationInvitation(pool, { token: invitation.token!, email })).toBe(false);
      const target = await pool.query<{ id: string }>('select id from aos_authz.membership where tenant_id=$1 and principal_id=$2', [tenantId, subject.id]);
      expect(await assignOrganizationRole(pool, { actorToken: manager.token, tenantId, membershipId: target.rows[0]!.id, role: 'elevated_admin' })).toBe(false);
      expect(await assignOrganizationRole(pool, { actorToken: manager.token, tenantId, membershipId: managerMembership.rows[0]!.id, role: 'worker_reader' })).toBe(false);
      const resource = await pool.query<{ id: string }>("insert into aos_authz.resource(tenant_id,kind) values ($1,'work_order') returning id", [tenantId]);
      expect((await authorizeResource(pool, { token: subject.token, portal: 'worker', resourceId: resource.rows[0]!.id, permission: 'worker.resource.read' })).allowed).toBe(true);
      expect(await revokeOrganizationRole(pool, { actorToken: manager.token, tenantId, membershipId: target.rows[0]!.id, role: 'worker_reader' })).toBe(true);
      expect((await authorizeResource(pool, { token: subject.token, portal: 'worker', resourceId: resource.rows[0]!.id, permission: 'worker.resource.read' })).allowed).toBe(false);
      expect(await assignOrganizationPermission(pool, { actorToken: manager.token, tenantId, membershipId: target.rows[0]!.id, permission: 'worker.resource.read' })).toBe(true);
      expect((await authorizeResource(pool, { token: subject.token, portal: 'worker', resourceId: resource.rows[0]!.id, permission: 'worker.resource.read' })).allowed).toBe(true);
      expect(await revokeOrganizationPermission(pool, { actorToken: manager.token, tenantId, membershipId: target.rows[0]!.id, permission: 'worker.resource.read' })).toBe(true);
      expect((await authorizeResource(pool, { token: subject.token, portal: 'worker', resourceId: resource.rows[0]!.id, permission: 'worker.resource.read' })).allowed).toBe(false);
      expect(await changeOrganizationMembership(pool, { actorToken: manager.token, tenantId, membershipId: target.rows[0]!.id, status: 'suspended' })).toBe(true);
      expect((await authorizeResource(pool, { token: subject.token, portal: 'worker', resourceId: resource.rows[0]!.id, permission: 'worker.resource.read' })).allowed).toBe(false);
      const auditRows = await pool.query<{ count: string }>('select count(*)::text as count from aos_authz.membership_change_event where tenant_id=$1', [tenantId]);
      expect(Number(auditRows.rows[0]!.count)).toBeGreaterThanOrEqual(8);
    } finally {
      if (tenants.length) {
        await pool.query('delete from aos_authz.membership_change_event where tenant_id=any($1::uuid[])', [tenants]);
        await pool.query('delete from aos_authz.membership_permission where membership_id in (select id from aos_authz.membership where tenant_id=any($1::uuid[]))', [tenants]);
        await pool.query('delete from aos_authz.membership_role where membership_id in (select id from aos_authz.membership where tenant_id=any($1::uuid[]))', [tenants]);
        await pool.query('delete from aos_authz.membership_invitation where tenant_id=any($1::uuid[])', [tenants]);
        await pool.query('delete from aos_authz.resource where tenant_id=any($1::uuid[])', [tenants]);
        await pool.query('delete from aos_authz.membership where tenant_id=any($1::uuid[])', [tenants]);
        await pool.query('delete from aos_authz.tenant where id=any($1::uuid[])', [tenants]);
      }
      if (ids.length) {
        await pool.query('delete from aos_identity.contact where principal_id=any($1::uuid[])', [ids]);
        await pool.query('delete from aos_identity.session where principal_id=any($1::uuid[])', [ids]);
        await pool.query('delete from aos_identity.principal where id=any($1::uuid[])', [ids]);
      }
      await pool.end();
    }
  });
});
