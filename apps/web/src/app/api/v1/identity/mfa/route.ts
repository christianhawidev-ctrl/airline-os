import { NextResponse } from 'next/server';
import { localIdentityContext } from './http';
import { resolveSession } from '../../../../../../../../packages/identity/src/service';
export const dynamic = 'force-dynamic';
const noStore = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
export async function GET(request: Request) {
  let context;
  try { context = localIdentityContext(request); } catch { context = null; }
  if (!context) return NextResponse.json({ error: 'Authentication is required.' }, { status: 401, headers: noStore });
  try {
    const session = await resolveSession(context.pool, { token: context.sessionToken, realm: context.realm });
    if (!session) return NextResponse.json({ error: 'Authentication is required.' }, { status: 401, headers: noStore });
    const [factor, codes, events] = await Promise.all([
      context.pool.query<{ enabled: boolean; enrolledAt: Date | null }>(`SELECT EXISTS(SELECT 1 FROM aos_identity.factor WHERE principal_id=$1 AND factor_type='totp' AND verified_at IS NOT NULL AND revoked_at IS NULL) AS enabled,
        (SELECT max(verified_at) FROM aos_identity.factor WHERE principal_id=$1 AND factor_type='totp' AND revoked_at IS NULL) AS "enrolledAt"`, [session.principalId]),
      context.pool.query<{ count: string }>(`SELECT count(*)::text AS count FROM aos_identity.recovery_code WHERE principal_id=$1 AND used_at IS NULL AND (expires_at IS NULL OR expires_at>clock_timestamp())`, [session.principalId]),
      context.pool.query<{ action: string; result: string; occurredAt: Date }>(`SELECT action,result,occurred_at AS "occurredAt" FROM aos_identity.identity_event WHERE principal_id=$1 AND risk_class IN ('authentication','sensitive') ORDER BY occurred_at DESC LIMIT 20`, [session.principalId]),
    ]);
    return NextResponse.json({ enabled: factor.rows[0]!.enabled, enrolledAt: factor.rows[0]!.enrolledAt, activeRecoveryCodes: Number(codes.rows[0]!.count), assurance: session.assurance, events: events.rows }, { headers: noStore });
  } catch { return NextResponse.json({ error: 'MFA status is temporarily unavailable.' }, { status: 503, headers: noStore }); }
}
