import { NextResponse } from 'next/server';
import { z } from 'zod';
import { localMfaKeyProvider } from '../../../../../../../../../packages/identity/src/mfa-key-composition';
import { replaceRecoveryCodes } from '../../../../../../../../../packages/identity/src/mfa';
import { localIdentityContext } from '../http';
export const dynamic = 'force-dynamic';
const schema = z.object({ currentPassword: z.string().min(15).max(1024), totpCode: z.string().regex(/^\d{6}$/) }).strict();
const noStore = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
export async function POST(request: Request) {
  let context;
  try { context = localIdentityContext(request); } catch { context = null; }
  if (!context) return NextResponse.json({ error: 'This request could not be authorized.' }, { status: 401, headers: noStore });
  let body: unknown;
  try { const raw = await request.text(); if (Buffer.byteLength(raw, 'utf8') > 2048) throw new Error('large'); body = JSON.parse(raw); }
  catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: noStore }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Recovery-code replacement could not be completed.' }, { status: 400, headers: noStore });
  try {
    const codes = await replaceRecoveryCodes(context.pool, localMfaKeyProvider(), { sessionToken: context.sessionToken, realm: context.realm, ...parsed.data });
    if (!codes) return NextResponse.json({ error: 'Recovery-code replacement could not be completed.' }, { status: 401, headers: noStore });
    return NextResponse.json({ status: 'replaced', codes, displayOnce: true }, { headers: noStore });
  } catch { return NextResponse.json({ error: 'Recovery-code replacement could not be completed.' }, { status: 503, headers: noStore }); }
}
