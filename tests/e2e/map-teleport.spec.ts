// P10-F9-T1: a click on the big map teleports the car to the nearest road; a drag or a panel button does not.
import { expect, test, type Page } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';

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
  const lat = view.lat - ((py - cy) * view.mPerPx) / 111_320;
  const lon = view.lon + ((px - cx) * view.mPerPx) / (111_320 * Math.cos((view.lat * Math.PI) / 180));
  await page.evaluate(([a, b]) => window.__rd.teleport(a, b), [lat, lon] as const);
  const api = await page.evaluate(() => window.__rd.state());
  const gap = Math.hypot(api.pose.position.x - clicked.pose.position.x, api.pose.position.z - clicked.pose.position.z);
  expect(gap).toBeLessThan(view.mPerPx * 20); // the two conversions differ by less than a few px on a view 900 km high
  expect(errors).toEqual([]);
});
