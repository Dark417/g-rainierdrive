// Task P2-M: minimap and big map in the real shell (fixture corridor page; the physics scene has no roads).
import { expect, test, type Page } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';

declare global {
  interface Window { __rd: DebugApi }
}

async function open(page: Page, url: string, scene: string): Promise<void> {
  await page.goto(url);
  await page.waitForFunction((s) => window.__rd?.scene() === s, scene, { timeout: 90_000 });
}

test('corridor: #minimap is drawn, = changes the zoom, M opens and closes #bigmap, autopilot survives the keys', async ({ page }) => {
  await open(page, '/tests/fixtures/corridor.html?tiles=off', 'corridor');
  await page.evaluate(() => localStorage.removeItem('rd.mapzoom'));
  await page.reload();
  await page.waitForFunction(() => window.__rd?.scene() === 'corridor');
  const mini = page.locator('#minimap');
  await expect(mini).toBeVisible();
  await page.evaluate(() => window.__rd.autopilot('loop'));
  await page.waitForTimeout(1500);
  const png = await mini.screenshot();
  expect(png.length).toBeGreaterThan(3000); // not a flat colour
  const z0 = await page.evaluate(() => window.__rd.map().zoom);
  await page.keyboard.press('Equal');
  const z1 = await page.evaluate(() => window.__rd.map().zoom);
  expect(z1).not.toBe(z0);
  await page.keyboard.press('Minus');
  expect(await page.evaluate(() => window.__rd.map().zoom)).toBe(z0);
  await expect(page.locator('#bigmap')).toBeHidden();
  await page.keyboard.press('KeyM');
  await expect(page.locator('#bigmap')).toBeVisible();
  expect(await page.evaluate(() => window.__rd.map().open)).toBe(true);
  await page.keyboard.press('KeyM');
  await expect(page.locator('#bigmap')).toBeHidden();
  await page.keyboard.press('KeyM');
  await page.keyboard.press('Escape');
  await expect(page.locator('#bigmap')).toBeHidden();
  // The map keys do not hand the car back from the autopilot: it keeps driving.
  const a = await page.evaluate(() => window.__rd.state().pose.position);
  await page.waitForTimeout(1000);
  const b = await page.evaluate(() => window.__rd.state().pose.position);
  expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(3);
});

test('big map: dragging pans it; the wheel zooms it', async ({ page }) => {
  await open(page, '/tests/fixtures/corridor.html?tiles=off', 'corridor');
  await page.keyboard.press('KeyM');
  const big = page.locator('#bigmap');
  await expect(big).toBeVisible();
  const before = await big.screenshot();
  const box = (await big.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 40, { steps: 5 });
  await page.mouse.up();
  const panned = await big.screenshot();
  expect(panned.equals(before)).toBe(false);
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(200);
  expect((await big.screenshot()).equals(panned)).toBe(false);
});

test('physics scene has no map; M does nothing', async ({ page }) => {
  await open(page, '/?scene=physics&tiles=off', 'physics');
  await expect(page.locator('#minimap')).toHaveCount(0);
  await page.keyboard.press('KeyM');
  await expect(page.locator('#bigmap')).toHaveCount(0);
  expect(await page.evaluate(() => window.__rd.map())).toEqual({ open: false, zoom: 0 });
});
