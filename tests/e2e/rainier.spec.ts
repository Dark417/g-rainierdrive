// P6-5: Paradise teleport via car menu / teleport menu, floating origin shift, and Shift 4x HUD badge.
import { expect, test } from '@playwright/test';

test('Shift shows 4x HUD badge and car menu can start at Paradise (Mt. Rainier)', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });

  await page.keyboard.down('ShiftLeft');
  expect(await page.evaluate(() => window.__rd.timeScale())).toBe(4);
  await expect(page.locator('#hud')).toContainText('4×');
  await page.keyboard.up('ShiftLeft');
  expect(await page.evaluate(() => window.__rd.timeScale())).toBe(1);
  // both Shift keys down, one released: still 4x until the other is released too (review P3)
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('ShiftRight');
  await page.keyboard.up('ShiftLeft');
  expect(await page.evaluate(() => window.__rd.timeScale())).toBe(4);
  await page.keyboard.up('ShiftRight');
  expect(await page.evaluate(() => window.__rd.timeScale())).toBe(1);

  await page.keyboard.press('KeyC');
  await page.locator('#car-menu [data-start-spot="paradise"]').click();
  await page.locator('#car-menu [data-car-drive]').click();
  await expect(page.locator('#car-menu')).toBeHidden();

  const st = await page.evaluate(() => window.__rd.state());
  expect(st.pose.position.y).toBeGreaterThan(1_400);
  expect(st.inConstraint).toBe(true);
  expect((await page.evaluate(() => window.__rd.chunks())).originShifts).toBeGreaterThanOrEqual(1);

  expect(errors).toEqual([]);
});
