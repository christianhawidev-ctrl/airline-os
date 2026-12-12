import { expect, test } from '@playwright/test';

const protectedPaths = ['/admin', '/system', '/firm', '/worker', '/customer'];
test('all protected portals deny anonymous and forged client identity claims', async ({ request }) => {
  for (const path of protectedPaths) {
    const response = await request.get(path, { headers: { cookie: 'role=admin; tenant_id=tenant-a', 'x-tenant-id': 'tenant-a', 'x-user-role': 'system' } });
    expect(response.status(), path).toBe(401);
    expect(response.headers()['cache-control']).toContain('no-store');
    const body = await response.text();
    expect(body).toContain('Authentication required');
    expect(body).not.toContain('tenant-a');
    expect(body).not.toContain('SYSTEM Emergency Control');
  }
});

test('five display environments are keyboard-accessible presentation choices at target widths', async ({ page }) => {
  const environments = ['exterior', 'interior', 'cockpit', 'control-centre', 'executive'];
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const picker = page.getByRole('combobox', { name: 'Display environment' });
    await expect(picker.locator('option')).toHaveCount(5);
    await picker.selectOption('exterior');
    await picker.focus();
    await page.keyboard.press('ArrowDown');
    await expect(picker).toHaveValue('interior');
    await expect.poll(() => page.locator('html').getAttribute('data-environment')).toBe('interior');
    for (const environment of environments) {
      await picker.selectOption(environment);
      await expect.poll(() => page.locator('html').getAttribute('data-environment')).toBe(environment);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px ${environment}`).toBeLessThanOrEqual(width);
    }
    for (const path of protectedPaths) {
      const response = await page.request.get(path);
      expect(response.status(), `${path} in ${width}px ${environments.at(-1)}`).toBe(401);
    }
  }
});
