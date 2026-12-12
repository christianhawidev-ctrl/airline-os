import { NextResponse } from 'next/server';

// Until P03 supplies a verified issuer/session service, every member-facing route fails closed.
// Client cookies, tenant headers and role claims are deliberately ignored here.
export function proxy() {
  const response = new NextResponse(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Authentication required</title><main><h1>Authentication required</h1><p>This workspace requires a verified Aviation OS identity. Sign-in is not available in this build.</p></main></html>',
    { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY' } },
  );
  return response;
}
export const config = { matcher: ['/admin/:path*', '/system/:path*', '/firm/:path*', '/worker/:path*', '/customer/:path*'] };
