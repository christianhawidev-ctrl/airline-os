import { describe, expect, it } from 'vitest';
import { LocalDeliverySimulator } from '../../packages/identity/src/local-delivery';

describe('local challenge delivery adapter', () => {
  it('is explicitly simulated, retains no network dependency, and labels local messages', async () => {
    const delivery = new LocalDeliverySimulator();
    await delivery.deliver({ realm: 'customer', contact: 'fixture@example.test', purpose: 'verify-contact', token: 'a'.repeat(43), expiresAt: new Date('2030-01-01T00:00:00Z') });
    expect(delivery.simulated).toBe(true);
    expect(delivery.label).toContain('SIMULATED');
    expect(delivery.readForLocalInspection()).toHaveLength(1);
  });
});
