// P11-F3-T2: help, car menu, teleports and the big map while the player is on foot. A teleport takes the car along and puts
// the person in it.
import { expect, test, type Page } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';

declare global {
  interface Window {
    __rd: DebugApi;
  }
}

const at = (page: Page) => page.evaluate(() => { const s = window.__rd.state(); return { ...s.pose.position, inside: s.inConstraint, road: s.roadName }; });
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

test('help, car menu, teleport menu, map search and script teleport on foot', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?scene=city&tiles=off&start=foot');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 120_000 });
  await page.evaluate(() => window.__rd.pause());
  const hint = page.locator('#car-hint'), help = page.locator('#help-overlay');
  const step = (n: number) => page.evaluate((k) => window.__rd.step(k), n);
  /** In the car now: E gets out beside it, where the hint for getting in shows; then the player is on foot again. */
  const wasInCar = async () => {
    await step(60);
    const seat = await at(page);
    await page.keyboard.press('KeyE');
    await expect(hint).toHaveText('E: get in');
    const out = await at(page);
    expect(out.inside).toBe(true);
    expect(apart(out, seat)).toBeGreaterThan(1);
    expect(apart(out, seat)).toBeLessThan(3.5);
    return seat;
  };

  // help: the keys of who is controlled now
  await page.keyboard.press('KeyH');
  await expect(help).toContainText('Run');
  await expect(help).not.toContainText('Handbrake');
  await page.keyboard.press('KeyH');

  // car menu: another vehicle, chosen from the street; the person stays where they are
  const before = await at(page);
  await page.keyboard.press('KeyC');
  await page.locator('#car-menu [data-car-id="toyota-tacoma"]').click();
  await page.locator('#car-menu [data-car-drive]').click();
  await expect(page.locator('#car-menu')).toBeHidden();
  expect((await page.evaluate(() => window.__rd.vehicle())).id).toBe('toyota-tacoma');
  await step(30);
  expect(apart(await at(page), before)).toBeLessThan(0.05);

  // car menu with a start spot, the teleport menu, the map's search, the script: each ends in the car at the new place
  await page.keyboard.press('KeyC');
  await page.locator('#car-menu [data-start-spot="stadiums"]').click();
  await page.locator('#car-menu [data-car-drive]').click();
  const stadiums = await wasInCar();
  expect(apart(stadiums, before)).toBeGreaterThan(2000);

  await page.keyboard.press('KeyT');
  await page.locator('#teleport-menu [data-teleport="pikePlace"]').click();
  const pike = await wasInCar();
  expect(apart(pike, stadiums)).toBeGreaterThan(1000);

  await page.keyboard.press('KeyM');
  await expect(page.locator('#bigmap')).toBeVisible();
  expect(await page.evaluate(() => window.__rd.teleportToPlace('Tacoma'))).toBe(true);
  await expect(page.locator('#bigmap')).toBeHidden();
  const tacoma = await wasInCar();
  expect(apart(tacoma, pike)).toBeGreaterThan(20_000);

  // a click on the big map (P10-F9-T1), 100 px right of and 40 px below the middle: over land with roads (beyond the network a click does nothing)
  await page.keyboard.press('KeyM');
  const box = (await page.locator('#bigmap').boundingBox())!;
  await page.mouse.click(Math.round(box.x + box.width / 2) + 100, Math.round(box.y + box.height / 2) + 40);
  await expect(page.locator('#bigmap')).toBeHidden();
  const clicked = await wasInCar();
  expect(apart(clicked, tacoma)).toBeGreaterThan(50);

  await page.evaluate(() => window.__rd.teleport('spaceNeedle'));
  const needle = await wasInCar();
  expect(apart(needle, { x: 0, z: 0 })).toBeLessThan(400);

  await page.evaluate(() => window.__rd.ferry('seattle-bainbridge'));
  const dock = await wasInCar();
  expect(apart(dock, needle)).toBeGreaterThan(5000);

  // in the car the help is the car's again, and W drives
  await page.keyboard.press('KeyE');
  await expect(hint).toBeHidden();
  await page.keyboard.press('KeyH');
  await expect(help).toContainText('Handbrake');
  await page.keyboard.press('KeyH');
  await page.evaluate(() => { window.__rd.input({ throttle: 1 }); window.__rd.step(180); });
  expect(await page.evaluate(() => window.__rd.state().speed)).toBeGreaterThan(5.5);
  expect(errors).toEqual([]);
});
