// P4 acceptance (browser): NPC vehicles and urban pedestrians spawn, move, respect caps, and cause 0 errors.
// Runs with ?scene=city&tiles=off so it works deterministically with or without data/cache. Locked for implementers.
import { expect, test } from '@playwright/test';

const URL = '/?scene=city&tiles=off';

type RdP4 = {
  scene(): string;
  resume(): void;
  step(n: number): void;
  pause(): void;
  teleport(p: string): void;
  trafficStats(): { vehicles: number; pedestrians: number };
};
declare global { interface Window { __rd: RdP4 } }

test('city scene spawns live NPC vehicles and urban pedestrians with bounded counts and 0 errors (F8.1-F8.4)', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(URL);
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });

  // Advance simulation 3 seconds (180 steps) so traffic fills the ring around Space Needle
  await page.evaluate(() => {
    window.__rd.pause();
    window.__rd.step(180);
  });
  const atNeedle = await page.evaluate(() => window.__rd.trafficStats());
  expect(atNeedle.vehicles, 'NPC vehicles around Space Needle').toBeGreaterThan(4);
  expect(atNeedle.vehicles).toBeLessThanOrEqual(45);
  expect(atNeedle.pedestrians, 'urban pedestrians around Space Needle').toBeGreaterThan(4);
  expect(atNeedle.pedestrians).toBeLessThanOrEqual(60);

  // Teleport to Pike Place and step again: counts remain populated and bounded
  await page.evaluate(() => {
    window.__rd.teleport('pikePlace');
    window.__rd.step(180);
  });
  const atPike = await page.evaluate(() => window.__rd.trafficStats());
  expect(atPike.vehicles).toBeGreaterThan(4);
  expect(atPike.vehicles).toBeLessThanOrEqual(45);
  expect(atPike.pedestrians).toBeGreaterThan(4);
  expect(atPike.pedestrians).toBeLessThanOrEqual(60);

  expect(errors).toEqual([]);
});
