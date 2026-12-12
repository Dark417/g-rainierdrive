// P6 acceptance (browser): Teleport to Paradise (Mt. Rainier), verify floating origin & bounded chunks, and 4x Shift fast-forward
// with 0 console errors (F7.3, F10.1-F10.3, D6). Locked for implementers.
import { expect, test } from '@playwright/test';

const URL = '/?scene=city&tiles=off';

type RdP6 = {
  scene(): string;
  state(): { pose: { position: { x: number; y: number; z: number } }; roadName: string; inConstraint: boolean };
  chunks(): { loaded: number; total: number; originShifts: number; origin: { x: number; y: number; z: number } };
  timeScale(): number;
};
declare global { interface Window { __rd: RdP6 } }

test('teleport to Paradise (Mt. Rainier), verify floating origin/chunks, and Shift 4x time-speed with 0 errors (F7.3, F10.1-F10.3)', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(URL);
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });

  // Open teleport menu and jump to Paradise
  await page.keyboard.press('KeyT');
  const btn = page.locator('#teleport-menu [data-teleport="paradise"]');
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(page.locator('#teleport-menu')).toBeHidden();

  const state = await page.evaluate(() => window.__rd.state());
  expect(state.pose.position.y).toBeGreaterThan(1_400);
  expect(state.inConstraint).toBe(true);

  const chunks = await page.evaluate(() => window.__rd.chunks());
  expect(chunks.originShifts).toBeGreaterThanOrEqual(1);
  expect(chunks.loaded).toBeGreaterThan(0);
  expect(chunks.loaded).toBeLessThan(40);

  // Hold Shift for 4x fast-forward gear
  expect(await page.evaluate(() => window.__rd.timeScale())).toBe(1);
  await page.keyboard.down('ShiftLeft');
  expect(await page.evaluate(() => window.__rd.timeScale())).toBe(4);
  await page.keyboard.up('ShiftLeft');
  expect(await page.evaluate(() => window.__rd.timeScale())).toBe(1);

  expect(errors).toEqual([]);
});
