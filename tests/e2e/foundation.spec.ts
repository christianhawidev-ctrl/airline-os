import { expect, test } from '@playwright/test';
test('public development landing identifies its non-operational status', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('One connected view');
  await expect(page.getByText('LOCAL DEVELOPMENT · NOT OPERATIONAL')).toBeVisible();
});
test('identity security interface provides sign-in and MFA controls without claiming a session', async ({ page }) => {
  await page.goto('/identity/security');
  await expect(page.getByRole('heading', { name: 'Account security' })).toBeVisible();
  await expect(page.getByLabel('Identity realm')).toBeVisible();
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByText(/unavailable in production/i)).toBeVisible();
});
test('identity registration and verification stay fail-closed by default', async ({ request }) => {
  const registration = await request.post('/api/v1/identity/register', { data: { realm: 'customer', email: 'fixture@example.test', password: 'a sufficiently long password' } });
  const verification = await request.post('/api/v1/identity/verify-contact', { data: { realm: 'customer', token: 'A'.repeat(43) } });
  const login = await request.post('/api/v1/identity/login', { data: { realm: 'customer', email: 'fixture@example.test', password: 'sufficiently long password' } });
  const logout = await request.post('/api/v1/identity/logout', { data: { realm: 'customer' } });
  const session = await request.get('/api/v1/identity/session?realm=customer');
  const membership = await request.post('/api/v1/organization/memberships', { data: { action: 'invite', tenantId: '00000000-0000-4000-8000-000000000001', realm: 'member', email: 'invite@example.test', role: 'worker_reader' } });
  expect(registration.status()).toBe(503);
  expect(verification.status()).toBe(503);
  expect(login.status()).toBe(503);
  expect(logout.status()).toBe(503);
  expect(session.status()).toBe(503);
  expect(membership.status()).toBe(503);
});
test('health endpoints report liveness and verified database schema readiness', async ({ request }) => {
  const live = await request.get('/api/v1/health/live');
  expect(live.status()).toBe(200);
  expect(await live.json()).toMatchObject({ status: 'live' });
  const ready = await request.get('/api/v1/health/ready');
  expect(ready.status()).toBe(200);
  const readyBody = await ready.json();
  expect(readyBody.status).toBe('ready');
  expect(readyBody.dependencies.database).toBe(process.env.DATABASE_REQUIRED === 'true' ? 'reachable' : 'not-required-in-local-mode');
});
