import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const protectedPaths = ['/admin', '/system', '/firm', '/worker', '/customer'];
test('public foundation has no automated axe WCAG 2.2 A/AA violations', async ({ page }) => {
  await page.goto('/');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});
test('all protected portals deny anonymous and forged client identity claims', async ({ request }) => {
  for (const path of protectedPaths) {
    for (const url of [path, `${path}/sensitive/record-1`]) {
      const response = await request.get(url, { headers: { cookie: 'role=admin; tenant_id=tenant-a', 'x-tenant-id': 'tenant-a', 'x-user-role': 'system' } });
      expect(response.status(), url).toBe(401);
      expect(response.headers()['cache-control']).toContain('no-store');
      const body = await response.text();
      expect(body).toContain('Authentication required');
      expect(body).not.toContain('tenant-a');
      expect(body).not.toContain('SYSTEM Emergency Control');
    }
    const mutation = await request.post(`${path}/actions/approve`, { data: { tenantId: 'tenant-a', role: 'system', decision: 'approve' } });
    expect(mutation.status(), `${path} POST`).toBe(401);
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
      for (const path of protectedPaths) {
        const response = await page.request.get(path);
        expect(response.status(), `${path} in ${width}px ${environment}`).toBe(401);
      }
    }
  }
});
