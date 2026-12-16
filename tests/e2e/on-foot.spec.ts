// P11-F2-T2 in the page: E gets out and in, W A S D walk to where the camera looks, Shift runs, the camera comes closer.
import { expect, test, type Page } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';

declare global {
  interface Window {
    __rd: DebugApi;
  }
}

const at = (page: Page) => page.evaluate(() => { const s = window.__rd.state(); return { ...s.pose.position, heading: s.heading, speed: s.speed, inside: s.inConstraint }; });
const step = (page: Page, n: number) => page.evaluate((k) => window.__rd.step(k), n);
/** Real frames while the simulation is paused: only the camera moves. */
const settle = (page: Page) => page.waitForTimeout(1500);

test('get out, walk, run, get in, drive', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 120_000 });
  await page.evaluate(() => window.__rd.pause());
  const hint = page.locator('#car-hint');
  await expect(hint).toBeHidden();
  const car = await at(page);

  // too fast: the key says why
  await page.evaluate(() => window.__rd.input({ throttle: 1 }));
  await step(page, 120);
  await page.keyboard.press('KeyE');
  await expect(hint).toHaveText('Stop the car first');
  await page.evaluate(() => window.__rd.input({ handbrake: 1 }));
  await step(page, 300);
  const stopped = await at(page);
  expect(Math.hypot(stopped.x - car.x, stopped.z - car.z)).toBeGreaterThan(1);

  await page.evaluate(() => window.__rd.input(null));
  await page.keyboard.press('KeyE');
  const out = await at(page);
  expect(Math.hypot(out.x - stopped.x, out.z - stopped.z)).toBeGreaterThan(1);
  expect(Math.hypot(out.x - stopped.x, out.z - stopped.z)).toBeLessThan(3);
  expect(out.inside).toBe(true);
  await expect(hint).toHaveText('E: get in');
  await settle(page);
  await page.screenshot({ path: 'tests/test-results/on-foot.png' });

  // W walks at 1.5 m/s to where the camera looks, Shift runs at 5 m/s and does not speed up the time; S comes back
  const leg = async (keys: string[], ticks: number): Promise<{ from: typeof out; to: typeof out; m: number }> => {
    const from = await at(page);
    for (const k of keys) await page.keyboard.down(k);
    await step(page, ticks);
    expect(await page.evaluate(() => window.__rd.timeScale())).toBe(1);
    for (const k of keys) await page.keyboard.up(k);
    await step(page, 20); // to a stand: the view follows somebody who moves
    const to = await at(page);
    return { from, to, m: Math.hypot(to.x - from.x, to.z - from.z) };
  };
  const back = await leg(['KeyS'], 120);
  expect(back.m).toBeGreaterThan(2.6);
  expect(back.m).toBeLessThan(3.2);
  expect(Math.cos(back.to.heading - out.heading), 'S turns the person round').toBeLessThan(-0.9);
  const run = await leg(['KeyS', 'ShiftLeft'], 120);
  expect(run.m).toBeGreaterThan(8);
  expect(run.to.inside).toBe(true);
  await expect(hint).toBeHidden();
  await page.keyboard.press('KeyE');
  await expect(hint).toHaveText('The car is too far away');

  // the mouse turns the view, and it stays turned: W now goes there
  await settle(page);
  await page.mouse.move(500, 300);
  await page.mouse.down();
  await page.mouse.move(500 + 314, 300, { steps: 5 }); // 314 px = a quarter turn
  await page.mouse.up();
  await page.waitForTimeout(4500); // the car's camera would have turned back by now
  const turned = await leg(['KeyW'], 30);
  expect(Math.abs(Math.sin(turned.to.heading - out.heading))).toBeGreaterThan(0.9);

  // back to the car by script, and off
  const back2 = await page.evaluate((c) => {
    for (let i = 0; i < 1800; i++) {
      const p = window.__rd.state().pose.position;
      if (Math.hypot(p.x - c.x, p.z - c.z) < 2.8) return true;
      window.__rd.input({ throttle: 1, run: 1, look: Math.atan2(c.x - p.x, -(c.z - p.z)) });
      window.__rd.step(1);
    }
    return false;
  }, stopped);
  expect(back2).toBe(true);
  await page.evaluate(() => window.__rd.input(null));
  await expect(hint).toHaveText('E: get in');
  await page.keyboard.press('KeyE');
  await expect(hint).toBeHidden();
  const again = await at(page);
  expect(Math.hypot(again.x - stopped.x, again.z - stopped.z)).toBeLessThan(0.1);
  const drive = await leg(['KeyW'], 180);
  expect(drive.m).toBeGreaterThan(8);
  expect(errors).toEqual([]);
});
