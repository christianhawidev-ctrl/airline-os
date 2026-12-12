import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { Pool } from 'pg';
import type { Pool as PgPool } from 'pg';
import { z } from 'zod';
import { loadConfig } from '../../../../../../../../packages/config/src/index';
import { acceptOrganizationInvitation, assignOrganizationPermission, assignOrganizationRole, cancelOrganizationInvitation, changeOrganizationMembership, inviteOrganizationMember, revokeOrganizationPermission, revokeOrganizationRole } from '../../../../../../../../packages/identity/src/governance';

export const dynamic = 'force-dynamic';
const uuid = z.string().uuid();
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('invite'), tenantId: uuid, realm: z.enum(['member','customer']), email: z.string().min(3).max(320), role: z.string().min(2).max(60), department: z.string().max(100).optional() }).strict(),
  z.object({ action: z.literal('accept'), token: z.string().regex(/^[A-Za-z0-9_-]{43}$/), email: z.string().min(3).max(320) }).strict(),
  z.object({ action: z.literal('cancel'), tenantId: uuid, invitationId: uuid }).strict(),
  z.object({ action: z.enum(['suspend','revoke']), tenantId: uuid, membershipId: uuid }).strict(),
  z.object({ action: z.literal('assign-role'), tenantId: uuid, membershipId: uuid, role: z.string().min(2).max(60) }).strict(),
  z.object({ action: z.literal('revoke-role'), tenantId: uuid, membershipId: uuid, role: z.string().min(2).max(60) }).strict(),
  z.object({ action: z.literal('assign-permission'), tenantId: uuid, membershipId: uuid, permission: z.string().min(2).max(100), expiresAt: z.string().datetime().optional() }).strict(),
  z.object({ action: z.literal('revoke-permission'), tenantId: uuid, membershipId: uuid, permission: z.string().min(2).max(100) }).strict(),
]);
const globalPool = globalThis as typeof globalThis & { aviationIdentityPool?: PgPool };
function getPool(url: string): PgPool { globalPool.aviationIdentityPool ??= new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 2_000, application_name: 'aviation-os-membership' }); return globalPool.aviationIdentityPool; }
function cookie(header: string | null, name: string): string | null { for (const item of (header ?? '').split(';')) { const [key,...value]=item.trim().split('='); if (key===name && value.length) { try{return decodeURIComponent(value.join('='));}catch{return null;} } } return null; }
function equal(a: string, b: string) { const x=Buffer.from(a);const y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y); }
const error = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { 'cache-control':'no-store', 'x-content-type-options':'nosniff' } });

export async function POST(request: Request) {
  let config; try { config=loadConfig(); } catch { return error('Membership service unavailable.',503); }
  if (!config.IDENTITY_AUTH_ENABLED || !config.DATABASE_REQUIRED || !config.DATABASE_URL || config.NODE_ENV==='production') return error('Membership service unavailable.',503);
  if (request.headers.get('origin') !== new URL(request.url).origin) return error('Request origin could not be verified.',403);
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json') return error('JSON body required.',415);
  let raw: string; try { raw=await request.text(); } catch { return error('Invalid request.',400); }
  if (Buffer.byteLength(raw,'utf8')>8192) return error('Request too large.',413);
  let input: unknown; try { input=JSON.parse(raw); } catch { return error('Invalid request.',400); }
  const parsed=schema.safeParse(input); if (!parsed.success) return error('Invalid membership request.',400);
  try {
    const pool=getPool(config.DATABASE_URL);
    const migrated=await pool.query('SELECT 1 FROM aos_meta.schema_migration WHERE version=$1',['0004_membership_governance']);
    if(migrated.rowCount!==1)return error('Membership service unavailable.',503);
    const data=parsed.data;
    if(data.action==='accept') {
      const accepted=await acceptOrganizationInvitation(pool,{token:data.token,email:data.email});
      return accepted?NextResponse.json({accepted:true},{headers:{'cache-control':'no-store'}}):error('Invitation could not be accepted.',400);
    }
    const tenant=await pool.query<{kind:string}>('SELECT kind FROM aos_authz.tenant WHERE id=$1',[data.tenantId]);
    const realm=tenant.rows[0]?.kind==='customer'?'customer':'member';
    const session=cookie(request.headers.get('cookie'),`aos_session_${realm}`);
    const csrf=cookie(request.headers.get('cookie'),`aos_csrf_${realm}`);
    const proof=request.headers.get('x-csrf-token');
    if(!session||!csrf||!proof||!equal(csrf,proof))return error('Authentication and anti-forgery proof are required.',401);
    let result: unknown;
    switch(data.action) {
      case 'invite': result=await inviteOrganizationMember(pool,{...data,actorToken:session}); break;
      case 'cancel': result=await cancelOrganizationInvitation(pool,{...data,actorToken:session}); break;
      case 'suspend': case 'revoke': result=await changeOrganizationMembership(pool,{...data,status:data.action==='suspend'?'suspended':'revoked',actorToken:session}); break;
      case 'assign-role': result=await assignOrganizationRole(pool,{...data,actorToken:session}); break;
      case 'revoke-role': result=await revokeOrganizationRole(pool,{...data,actorToken:session}); break;
      case 'assign-permission': result=await assignOrganizationPermission(pool,{...data,actorToken:session,expiresAt:data.expiresAt?new Date(data.expiresAt):undefined}); break;
      case 'revoke-permission': result=await revokeOrganizationPermission(pool,{...data,actorToken:session}); break;
    }
    return NextResponse.json(result,{headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
  } catch { return error('Membership operation could not be completed.',503); }
}
