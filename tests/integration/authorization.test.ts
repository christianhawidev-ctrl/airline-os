import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { Client, Pool } from 'pg';
import { challengeTokenDigest, newChallengeToken } from '../../packages/identity/src/index';
import { authorizeResource } from '../../packages/identity/src/authorization';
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
        await pool.query('delete from aos_authz.privileged_authority where principal_id=any($1::uuid[])', [ids]);
        await pool.query('delete from aos_identity.session where principal_id=any($1::uuid[])', [ids]);
        await pool.query('delete from aos_identity.principal where id=any($1::uuid[])', [ids]);
      }
      if (tenants.length) await pool.query('delete from aos_authz.tenant where id=any($1::uuid[])', [tenants]);
      await pool.end();
    }
  });
});
