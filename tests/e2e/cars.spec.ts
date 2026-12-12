// P5-4: car menu basics on the city scene (headless Chromium, tiles off).
import { expect, test } from '@playwright/test';

type Rd = {
  scene(): string;
  vehicle(): { id: string; brand: string; model: string; body: string; color: string };
  setVehicle(id: string, color?: string): void;
  ui(): { carMenuOpen?: boolean; helpOpen: boolean };
};
declare global { interface Window { __rd: Rd } }

test('C toggles the car menu, Esc closes it, setVehicle and persistence work', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  expect((await page.evaluate(() => window.__rd.vehicle())).id).toBe('toyota-camry');
  await page.keyboard.press('KeyC');
  await expect(page.locator('#car-menu')).toBeVisible();
  await page.keyboard.press('KeyH');
  await expect(page.locator('#car-menu')).toBeHidden();
  await expect(page.locator('#help-overlay')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyC');
  await page.keyboard.press('Escape');
  await expect(page.locator('#car-menu')).toBeHidden();
  await page.evaluate(() => window.__rd.setVehicle('tesla-model-y', '#ffffff'));
  expect(await page.evaluate(() => window.__rd.vehicle())).toMatchObject({ id: 'tesla-model-y', color: '#ffffff' });
  await expect(page.evaluate(() => window.__rd.setVehicle('nope'))).rejects.toThrow();
  await page.reload();
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  expect((await page.evaluate(() => window.__rd.vehicle())).id).toBe('tesla-model-y');
  expect(errors).toEqual([]);
});
