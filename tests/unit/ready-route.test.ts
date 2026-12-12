import { beforeEach, describe, expect, it, vi } from 'vitest';
const poolState = vi.hoisted(() => ({ query: vi.fn(), end: vi.fn() }));
vi.mock('pg', () => ({ Pool: class { query(...args: unknown[]) { return poolState.query(...args); } end() { return poolState.end(); } } }));
import { GET } from '../../apps/web/src/app/api/v1/health/ready/route';

const originalEnv = { ...process.env };
beforeEach(() => {
  process.env = { ...originalEnv, DATABASE_REQUIRED: 'true', DATABASE_URL: 'postgresql://secret-user:super-secret@127.0.0.1:5432/private-db' };
  poolState.query.mockReset();
  poolState.end.mockReset();
});

describe('database-aware readiness', () => {
  it('returns ready when database is reachable', async () => {
    poolState.query.mockResolvedValue({ rowCount: 1, rows: [{ version: '0001_foundation' }] });
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ready', dependencies: { database: 'reachable' } });
    expect(poolState.end).toHaveBeenCalledOnce();
  });
  it('fails readiness when the required schema version is absent', async () => {
    poolState.query.mockResolvedValue({ rowCount: 0, rows: [] });
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: 'not-ready', dependencies: { database: 'schema-mismatch' } });
  });
  it('fails closed without exposing connection details when database is unavailable', async () => {
    poolState.query.mockRejectedValue(new Error('password authentication failed for postgresql://super-secret'));
    const response = await GET();
    expect(response.status).toBe(503);
    const body = await response.text();
    expect(body).toContain('unavailable');
    expect(body).not.toContain('super-secret');
    expect(body).not.toContain('private-db');
    expect(poolState.end).toHaveBeenCalledOnce();
  });
});
