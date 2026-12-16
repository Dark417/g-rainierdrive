// P12-F3-T2: a flight with the keyboard only: T menu, E takes off, A/D turn, Shift is four times as fast, R goes back.
import { expect, test, type Page } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';

declare global {
  interface Window {
    __rd: DebugApi;
  }
}

const state = (page: Page) => page.evaluate(() => ({ ...window.__rd.state(), flight: window.__rd.flight() }));

test('T menu, "E: fly", take off, turn, 4x time, HUD and help, R, and a teleport ends it', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 120_000 });
  const hint = page.locator('#car-hint'), hud = page.locator('#hud');
  expect(await page.evaluate(() => window.__rd.flight())).toBeNull();

  await page.keyboard.press('KeyT');
  await page.locator('[data-teleport="campMuir"]').click();
  await expect(page.locator('#teleport-menu')).toBeHidden();
  await expect(hint).toHaveText('E: fly');
  await expect(hud).toContainText('m up');
  const start = await state(page);
  expect(start.flight!.waiting).toBe(true);
  expect(start.pose.position.y).toBeGreaterThan(3000);
  await page.keyboard.press('KeyH');
  await expect(page.locator('#help-overlay')).toContainText('Take off');
  await page.keyboard.press('KeyH');

  await page.keyboard.press('KeyE');
  await expect(hint).toBeHidden();
  await page.evaluate(() => window.__rd.pause());
  const before = await state(page);
  expect(before.flight!.waiting).toBe(false);
  await page.keyboard.down('KeyD');
  await page.evaluate(() => window.__rd.step(120));
  await page.keyboard.up('KeyD');
  const turned = await state(page);
  expect(Math.sin(turned.heading - before.heading)).toBeGreaterThan(0.2); // to the right
  expect(turned.pose.position.y).toBeLessThan(before.pose.position.y);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'tests/test-results/flight.png' });

  await page.evaluate(() => window.__rd.resume());
  await page.keyboard.down('ShiftLeft');
  expect(await page.evaluate(() => window.__rd.timeScale())).toBe(4);
  await expect(hud).toContainText('4×');
  await page.waitForTimeout(1500);
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.press('KeyE');
  await expect(hint).toHaveText('Land first');
  expect((await state(page)).inConstraint).toBe(true);

  await page.keyboard.press('KeyR');
  const back = await state(page);
  expect(back.flight!.waiting).toBe(true);
  expect(back.pose.position).toEqual(start.pose.position);

  await page.keyboard.press('KeyT');
  await page.keyboard.press('Digit1');
  const city = await state(page);
  expect(city.flight).toBeNull();
  expect(Math.hypot(city.pose.position.x, city.pose.position.z)).toBeLessThan(500);
  expect(errors).toEqual([]);
});
