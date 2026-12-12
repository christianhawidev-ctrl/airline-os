import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST as register } from '../../apps/web/src/app/api/v1/identity/register/route';
import { POST as verify } from '../../apps/web/src/app/api/v1/identity/verify-contact/route';
import { POST as login } from '../../apps/web/src/app/api/v1/identity/login/route';
import { POST as logout } from '../../apps/web/src/app/api/v1/identity/logout/route';
import { GET as session } from '../../apps/web/src/app/api/v1/identity/session/route';

afterEach(() => vi.unstubAllEnvs());
function enableRoute() {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('IDENTITY_PUBLIC_REGISTRATION_ENABLED', 'true');
  vi.stubEnv('IDENTITY_AUTH_ENABLED', 'true');
  vi.stubEnv('DATABASE_REQUIRED', 'true');
  vi.stubEnv('DATABASE_URL', 'postgresql://local:local@127.0.0.1:5432/aviation_os');
  vi.stubEnv('CONTACT_ENCRYPTION_KEY', Buffer.alloc(32, 4).toString('base64'));
  vi.stubEnv('CONTACT_LOOKUP_KEY', Buffer.alloc(32, 5).toString('base64'));
}
function jsonRequest(path: string, payload: unknown) {
  return new Request(`http://local${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
}

describe('public identity HTTP boundaries', () => {
  it('fails closed by default when registration and verification are disabled', async () => {
    vi.stubEnv('IDENTITY_PUBLIC_REGISTRATION_ENABLED', 'false');
    const regResponse = await register(jsonRequest('/api/v1/identity/register', {}));
    const verifyResponse = await verify(jsonRequest('/api/v1/identity/verify-contact', {}));
    const loginResponse = await login(jsonRequest('/api/v1/identity/login', {}));
    const logoutResponse = await logout(jsonRequest('/api/v1/identity/logout', {}));
    const sessionResponse = await session(new Request('http://local/api/v1/identity/session?realm=customer'));
    expect(regResponse.status).toBe(503);
    expect(verifyResponse.status).toBe(503);
    expect(loginResponse.status).toBe(503);
    expect(logoutResponse.status).toBe(503);
    expect(sessionResponse.status).toBe(503);
    expect(regResponse.headers.get('cache-control')).toBe('no-store');
  });

  it('rejects unexpected registration fields under strict input validation', async () => {
    enableRoute();
    const response = await register(jsonRequest('/api/v1/identity/register', {
      realm: 'customer', email: 'pilot@example.test', password: 'a sufficiently long password', tenantId: 'forged',
    }));
    expect(response.status).toBe(400);
  });

  it('rejects unsupported content type and oversized registration bodies before database access', async () => {
    enableRoute();
    const unsupported = await register(new Request('http://local/api/v1/identity/register', { method: 'POST', body: '{}' }));
    const oversized = await register(new Request('http://local/api/v1/identity/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: ' '.repeat(8193) }));
    expect(unsupported.status).toBe(415);
    expect(oversized.status).toBe(413);
  });

  it('rejects unsupported session audiences and anonymous session lookup before database access', async () => {
    enableRoute();
    const invalidAudience = await session(new Request('http://local/api/v1/identity/session?realm=admin'));
    const noCookie = await session(new Request('http://local/api/v1/identity/session?realm=customer'));
    expect(invalidAudience.status).toBe(400);
    expect(noCookie.status).toBe(401);
  });

  it('rejects unexpected login fields and logout without same-origin CSRF proof before database access', async () => {
    enableRoute();
    const invalidLogin = await login(jsonRequest('/api/v1/identity/login', { realm: 'customer', email: 'person@example.test', password: 'password', tenantId: 'forged' }));
    const missingCsrf = await logout(new Request('http://local/api/v1/identity/logout', {
      method: 'POST', headers: { origin: 'http://local', 'content-type': 'application/json' }, body: JSON.stringify({ realm: 'customer' }),
    }));
    expect(invalidLogin.status).toBe(400);
    expect(missingCsrf.status).toBe(403);
  });

  it('rejects privileged/cross-audience and malformed verification input before database access', async () => {
    enableRoute();
    const privileged = await verify(jsonRequest('/api/v1/identity/verify-contact', { realm: 'admin', token: 'A'.repeat(43) }));
    const malformed = await verify(jsonRequest('/api/v1/identity/verify-contact', { realm: 'customer', token: 'not-a-token' }));
    expect(privileged.status).toBe(400);
    expect(malformed.status).toBe(400);
  });
});
