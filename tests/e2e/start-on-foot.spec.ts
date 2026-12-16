// P11-F3-T1: the game starts on foot at the Space Needle with the car a few steps away; `?start=car` (and this test server's
// VITE_RD_START) starts in the car as before.
import { expect, test, type Page } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';

declare global {
  interface Window {
    __rd: DebugApi;
  }
}

async function open(page: Page, query: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`/?scene=city&tiles=off${query}`);
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 120_000 });
  return errors;
}
const at = (page: Page) => page.evaluate(() => { const s = window.__rd.state(); return { ...s.pose.position, heading: s.heading, inside: s.inConstraint }; });

test('on foot beside the Space Needle, the car 10 to 30 m away; walk there, get in, drive off', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await open(page, '&start=foot');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'tests/test-results/start-on-foot.png' });
  const foot = await at(page);
  expect(foot.inside).toBe(true);
  expect(Math.hypot(foot.x, foot.z)).toBeLessThan(150);

  // the same page with the old start says where the car is
  const other = await page.context().newPage();
  await open(other, '&start=car');
  const car = await at(other);
  await other.close();
  const gap = Math.hypot(car.x - foot.x, car.z - foot.z);
  expect(gap).toBeGreaterThan(10);
  expect(gap).toBeLessThan(30);
  expect(Math.cos(foot.heading - Math.atan2(car.x - foot.x, -(car.z - foot.z))), 'the person looks at the car').toBeGreaterThan(0.98);

  // only the keys: the camera looks at the car too, so W goes there
  await page.evaluate(() => window.__rd.pause());
  await page.keyboard.down('KeyW');
  const hint = page.locator('#car-hint');
  for (let i = 0; i < 60 && !(await hint.isVisible()); i++) {
    await page.evaluate(() => window.__rd.step(20));
    await page.waitForTimeout(80); // a frame, for the hint
  }
  await page.keyboard.up('KeyW');
  await expect(hint).toHaveText('E: get in');
  await page.keyboard.press('KeyE');
  const seat = await at(page);
  expect(Math.hypot(seat.x - car.x, seat.z - car.z)).toBeLessThan(0.1);
  await page.keyboard.down('KeyW');
  await page.evaluate(() => window.__rd.step(180));
  await page.keyboard.up('KeyW');
  const gone = await at(page);
  expect(Math.hypot(gone.x - car.x, gone.z - car.z)).toBeGreaterThan(8);
  expect(errors).toEqual([]);
});

test('without the parameter this server starts in the car: the tests keep their start', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await open(page, '');
  await page.keyboard.press('KeyH'); // a key that moves nothing, so that the scene runs
  await expect(page.locator('#car-hint')).toBeHidden();
  await page.evaluate(() => { window.__rd.pause(); window.__rd.input({ throttle: 1 }); window.__rd.step(240); });
  expect(await page.evaluate(() => window.__rd.state().speed), 'faster than anybody runs').toBeGreaterThan(6);
  expect(errors).toEqual([]);
});
