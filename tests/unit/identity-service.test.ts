import { describe, expect, it, vi } from 'vitest';
import type { Pool } from 'pg';
import { consumeChallenge, registerPublicIdentity, resolveSession } from '../../packages/identity/src/service';

function poolStub(): Pool {
  return { connect: vi.fn(async () => { throw new Error('Database must not be reached'); }) } as unknown as Pool;
}

describe('identity service boundary behavior', () => {
  it('rejects privileged registration realms before touching persistence', async () => {
    const pool = poolStub();
    const deliver = vi.fn();
    await expect(registerPublicIdentity(pool, { realm: 'admin' as 'customer', email: 'operator@example.com', password: 'a-long-enough-password' }, { deliver })).rejects.toThrow('Public registration is not enabled');
    expect(pool.connect).not.toHaveBeenCalled();
    expect(deliver).not.toHaveBeenCalled();
  });

  it('rejects malformed session tokens before touching persistence', async () => {
    const pool = poolStub();
    await expect(resolveSession(pool, { token: 'not-a-token', realm: 'customer' })).rejects.toThrow('Challenge token is malformed');
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('rejects malformed challenge tokens before touching persistence', async () => {
    const pool = poolStub();
    await expect(consumeChallenge(pool, { token: 'not-a-token', realm: 'customer', purpose: 'verify-contact' })).rejects.toThrow('Challenge token is malformed');
    expect(pool.connect).not.toHaveBeenCalled();
  });
});
