// P10-F9-T2: landmarks on both maps open a card; its button drives there; Escape closes the card before the map.
import { expect, test } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';

declare global {
  interface Window { __rd: DebugApi }
}

test.setTimeout(180_000);

test('big map and minimap: click a landmark, read its card, go there', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  await page.evaluate(() => window.__rd.pause());
  const card = page.locator('#landmark-card');
  await expect(card).toBeHidden();

  // Paradise is far from every other landmark: its icon is drawn at any zoom
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(300);
  const start = await page.evaluate(() => window.__rd.state().pose.position);
  const box = (await page.locator('#bigmap').boundingBox())!;
  const v = (await page.evaluate(() => window.__rd.map().view))!;
  const at = (lat: number, lon: number) => ({
    x: box.x + box.width / 2 + ((lon - v.lon) * 111_320 * Math.cos((v.lat * Math.PI) / 180)) / v.mPerPx,
    y: box.y + box.height / 2 - ((lat - v.lat) * 111_320) / v.mPerPx,
  });
  const p = at(46.7865, -121.7366);
  await page.mouse.click(p.x, p.y);
  await expect(card).toBeVisible();
  await expect(card).toContainText('Paradise, Mount Rainier');
  expect(await page.evaluate(() => window.__rd.state().pose.position)).toEqual(start);
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  expect(await page.evaluate(() => window.__rd.map().open)).toBe(true);

  await page.mouse.click(p.x, p.y);
  await page.locator('[data-landmark-go]').click();
  await expect(card).toBeHidden();
  await expect(page.locator('#bigmap')).toBeHidden();
  const there = await page.evaluate(() => window.__rd.state());
  expect(there.inConstraint).toBe(true);
  expect(there.pose.position.y).toBeGreaterThan(1_200); // up on the mountain

  // minimap: beside the Space Needle its diamond is inside the 600 m view; north is the car's heading
  await page.evaluate(() => window.__rd.teleport('spaceNeedle'));
  await page.waitForTimeout(300);
  const s = await page.evaluate(() => window.__rd.state());
  const mini = (await page.locator('#minimap').boundingBox())!;
  const widths = [5000, 2500, 1200, 600, 300];
  const scale = mini.width / widths[await page.evaluate(() => window.__rd.map().zoom)];
  const dx = -s.pose.position.x, dz = -s.pose.position.z; // the Space Needle is the origin
  const mx = mini.width / 2 + (dx * Math.cos(s.heading) + dz * Math.sin(s.heading)) * scale;
  const my = mini.height / 2 - (dx * Math.sin(s.heading) - dz * Math.cos(s.heading)) * scale;
  await page.mouse.click(mini.x + mx, mini.y + my);
  await expect(card).toBeVisible();
  await expect(card).toContainText('Space Needle');
  await page.screenshot({ path: 'tests/test-results/landmark-card.png' });
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});
