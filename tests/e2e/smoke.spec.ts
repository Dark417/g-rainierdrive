import { expect, test } from '@playwright/test';

test('page loads without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?tiles=off');
  await expect(page).toHaveTitle('Rainier Drive');
  expect(errors).toEqual([]);
});

test('unknown scene shows an error on the page', async ({ page }) => {
  await page.goto('/?scene=bogus&tiles=off');
  await expect(page.locator('body')).toContainText('Unknown scene: bogus');
});
