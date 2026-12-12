import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLogger } from '../../packages/observability/src/index';
afterEach(() => vi.restoreAllMocks());
describe('structured logger', () => {
  it('redacts secret-like fields and emits structured JSON', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    createLogger('debug').info('login', { requestId: 'r-1', password: 'never-log-this', nested: { accessToken: 'hidden' } });
    const output = JSON.parse(String(spy.mock.calls[0]?.[0]));
    expect(output.requestId).toBe('r-1');
    expect(output.password).toBe('[REDACTED]');
    expect(output.nested.accessToken).toBe('[REDACTED]');
  });
  it('filters events below minimum level', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    createLogger('warn').info('filtered');
    expect(spy).not.toHaveBeenCalled();
  });
});
