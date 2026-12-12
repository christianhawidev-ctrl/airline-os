import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../../apps/web/src/app/api/v1/identity/register/route';

afterEach(() => vi.unstubAllEnvs());
function enableRoute() {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('IDENTITY_PUBLIC_REGISTRATION_ENABLED', 'true');
  vi.stubEnv('DATABASE_REQUIRED', 'true');
  vi.stubEnv('DATABASE_URL', 'postgresql://local:local@127.0.0.1:5432/aviation_os');
  vi.stubEnv('CONTACT_ENCRYPTION_KEY', Buffer.alloc(32, 4).toString('base64'));
  vi.stubEnv('CONTACT_LOOKUP_KEY', Buffer.alloc(32, 5).toString('base64'));
}

describe('public registration HTTP boundary', () => {
  it('fails closed by default when public registration is disabled', async () => {
    vi.stubEnv('IDENTITY_PUBLIC_REGISTRATION_ENABLED', 'false');
    const response = await POST(new Request('http://local/api/v1/identity/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }));
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('rejects an unexpected field under strict input validation', async () => {
    enableRoute();
    const response = await POST(new Request('http://local/api/v1/identity/register', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ realm: 'customer', email: 'pilot@example.test', password: 'a sufficiently long password', tenantId: 'forged' }),
    }));
    expect(response.status).toBe(400);
  });

  it('rejects unsupported content type and oversized bodies before database access', async () => {
    enableRoute();
    const unsupported = await POST(new Request('http://local/api/v1/identity/register', { method: 'POST', body: '{}' }));
    const oversized = await POST(new Request('http://local/api/v1/identity/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: ' '.repeat(8193) }));
    expect(unsupported.status).toBe(415);
    expect(oversized.status).toBe(413);
  });
});
