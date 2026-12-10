// The cases of tests/acceptance/P1/browser.acceptance.spec.ts, run on the test-only page tests/fixtures/corridor.html:
// the real shell and game with the corridor scene, loop and teleports built from tests/fixtures/mini-roads.json
// (synthetic, about 800 m x 2800 m; "seatac" is at z = 2800, not 20 km). The real-data page is owed until P1-2.
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';

declare global {
  interface Window { __rd: DebugApi }
}

const URL = '/tests/fixtures/corridor.html?tiles=off';

async function open(page: Page): Promise<{ errors: string[]; foreign: string[] }> {
  const errors: string[] = [];
  const foreign: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) foreign.push(r.url()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.__rd?.scene() === 'corridor', undefined, { timeout: 90_000 });
  return { errors, foreign };
}

test('the fixture corridor loads in under 5 s with a picture, inside the corridor, and talks to nobody but localhost', async ({ page }) => {
  const t0 = Date.now();
  const { errors, foreign } = await open(page);
  expect(Date.now() - t0).toBeLessThan(5000);
  await page.waitForTimeout(800);
  const png = await page.locator('canvas').screenshot();
  mkdirSync('reports/e2e', { recursive: true });
  writeFileSync('reports/e2e/corridor-fixture.png', png);
  expect(png.length).toBeGreaterThan(5000);
  const s = await page.evaluate(() => window.__rd.state());
  expect(s.inConstraint).toBe(true);
  expect(s.roadName.length).toBeGreaterThan(0);
  expect(Math.hypot(s.pose.position.x, s.pose.position.z)).toBeLessThan(400);
  expect(errors).toEqual([]);
  expect(foreign).toEqual([]);
});

test('the HUD shows the speed in mph and the road name (F6.1, F6.2)', async ({ page }) => {
  await open(page);
  const hud = page.locator('#hud');
  await expect(hud).toContainText('mph');
  const road = await page.evaluate(() => window.__rd.state().roadName);
  expect(road).toBe('SR 99'); // the fixture way nearest the origin has a ref and no name
  await expect(hud).toContainText(road);
  await page.evaluate(() => { window.__rd.pause(); window.__rd.input({ throttle: 1 }); window.__rd.step(240); window.__rd.resume(); });
  await page.waitForTimeout(600);
  const text = (await hud.textContent()) ?? '';
  const mph = Number(/(\d+)\s*mph/.exec(text)?.[1]);
  const speed = await page.evaluate(() => window.__rd.state().speed);
  expect(mph).toBeGreaterThan(3);
  expect(Math.abs(mph - Math.abs(speed) * 2.23694)).toBeLessThan(8);
});

test('the physics scene HUD shows only the speed', async ({ page }) => {
  await page.goto('/?scene=physics&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'physics', undefined, { timeout: 60_000 });
  await expect(page.locator('#hud')).toHaveText('0 mph');
  expect(await page.evaluate(() => window.__rd.state().roadName)).toBe('');
});
