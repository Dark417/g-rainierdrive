// P10-F9-T1: a click on the big map teleports the car to the nearest road; a drag or a panel button does not.
import { expect, test, type Page } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';
import { createEnu } from '../../src/engine/geo';
import { ORIGIN } from '../../src/games/rainier-drive/roads';

declare global {
  interface Window { __rd: DebugApi }
}

test.setTimeout(180_000);

async function openMap(page: Page): Promise<{ x: number; y: number; width: number; height: number }> {
  await page.keyboard.press('KeyM');
  await expect(page.locator('#bigmap')).toBeVisible();
  await page.waitForTimeout(300); // one drawn frame: the view has its size
  return (await page.locator('#bigmap').boundingBox())!;
}

/** The car stands within 1 m of where `__rd.teleport` puts it for the point `dx`, `dy` pixels from the middle of the view. */
async function samePlace(page: Page, view: { lat: number; lon: number; mPerPx: number }, dx: number, dy: number): Promise<void> {
  const at = () => page.evaluate(() => window.__rd.state().pose.position);
  const enu = createEnu(ORIGIN), c = enu.toLocal({ lat: view.lat, lon: view.lon });
  const { lat, lon } = enu.toLatLon({ x: c.x + dx * view.mPerPx, y: 0, z: c.z + dy * view.mPerPx });
  const clicked = await at();
  await page.evaluate(([a, b]) => window.__rd.teleport(a, b), [lat, lon] as const);
  const api = await at();
  expect(Math.hypot(api.x - clicked.x, api.z - clicked.z)).toBeLessThan(1);
}

test('click = teleport, same as __rd.teleport(lat, lon); drag and search bar do not move the car', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  await page.evaluate(() => window.__rd.pause()); // the car stays exactly where a teleport puts it

  const box = await openMap(page);
  const start = await page.evaluate(() => window.__rd.state());
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;

  // a drag pans
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy + 10, { steps: 4 });
  await page.mouse.up();
  expect(await page.evaluate(() => window.__rd.map().open)).toBe(true);
  // a click into the search field is not a click on the map
  await page.locator('[data-map-search]').click();
  expect(await page.evaluate(() => window.__rd.map().open)).toBe(true);
  expect((await page.evaluate(() => window.__rd.state())).pose.position).toEqual(start.pose.position);

  // a click 100 px right of and 40 px below the middle
  const view = (await page.evaluate(() => window.__rd.map().view))!;
  const px = Math.round(cx) + 100, py = Math.round(cy) + 40;
  await page.mouse.click(px, py);
  await expect(page.locator('#bigmap')).toBeHidden();
  const clicked = await page.evaluate(() => window.__rd.state());
  expect(clicked.inConstraint).toBe(true);
  expect(clicked.roadName).not.toBe(start.roadName);
  const moved = Math.hypot(clicked.pose.position.x - start.pose.position.x, clicked.pose.position.z - start.pose.position.z);
  expect(moved).toBeGreaterThan(20_000);

  // the same point by the debug API: same pose
  await samePlace(page, view, px - cx, py - cy);

  // all the way out, a click into the empty corner, far from every road, goes to the nearest one too (review PR16 finding 1)
  await openMap(page);
  await page.mouse.move(cx, cy);
  for (let k = 0; k < 20; k++) await page.mouse.wheel(0, 600);
  await page.waitForTimeout(300);
  const wide = (await page.evaluate(() => window.__rd.map().view))!;
  await page.mouse.click(box.x + 40, cy);
  await expect(page.locator('#bigmap')).toBeHidden();
  await samePlace(page, wide, box.x + 40 - cx, 0);
  expect(errors).toEqual([]);
});
