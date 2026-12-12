import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../packages/config/src/index';
describe('configuration', () => {
  it('provides safe local defaults', () => { expect(loadConfig({}).HOST).toBe('0.0.0.0'); });
  it('rejects an invalid port', () => { expect(() => loadConfig({ PORT: '70000' })).toThrow(/Invalid configuration/); });
  it('requires a database URL when database readiness is enforced', () => { expect(() => loadConfig({ DATABASE_REQUIRED: 'true' })).toThrow(/DATABASE_URL/); });
  it('accepts explicit required database configuration', () => { expect(loadConfig({ DATABASE_REQUIRED: 'true', DATABASE_URL: 'postgres://localhost/aos' }).DATABASE_REQUIRED).toBe(true); });
});
