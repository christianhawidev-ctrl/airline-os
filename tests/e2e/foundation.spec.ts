import { expect, test } from '@playwright/test';
test('public development landing identifies its non-operational status', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('One connected view');
  await expect(page.getByText('LOCAL DEVELOPMENT · NOT OPERATIONAL')).toBeVisible();
});
test('liveness endpoint returns the minimal health contract', async ({ request }) => {
  const response = await request.get('/api/v1/health/live');
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: 'live' });
});
