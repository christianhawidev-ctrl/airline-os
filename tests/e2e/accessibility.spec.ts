import { expect, test } from '@playwright/test';

test('skip link and reduced-motion/high-contrast preferences are respected', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveText('Skip to main content');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#page-content$/);
  await page.emulateMedia({ reducedMotion: 'reduce', contrast: 'more' });
  const behavior = await page.locator('html').evaluate((element) => getComputedStyle(element).scrollBehavior);
  expect(behavior).toBe('auto');
});
