// Tasks P4-4: E2E check for live NPC vehicles and urban pedestrians in city scene.
import { expect, test } from '@playwright/test';

test('city scene spawns bounded NPC traffic and pedestrians with 0 errors', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });

  await page.evaluate(() => {
    window.__rd.pause();
    window.__rd.step(180);
  });
  const s1 = await page.evaluate(() => window.__rd.trafficStats());
  expect(s1.vehicles).toBeGreaterThan(4);
  expect(s1.vehicles).toBeLessThanOrEqual(45);
  expect(s1.pedestrians).toBeGreaterThan(4);
  expect(s1.pedestrians).toBeLessThanOrEqual(60);

  await page.evaluate(() => {
    window.__rd.teleport('stadiums');
    window.__rd.step(180);
  });
  const s2 = await page.evaluate(() => window.__rd.trafficStats());
  expect(s2.vehicles).toBeGreaterThan(4);
  expect(s2.vehicles).toBeLessThanOrEqual(45);
  expect(s2.pedestrians).toBeGreaterThan(0);
  expect(s2.pedestrians).toBeLessThanOrEqual(60);

  expect(errors).toEqual([]);
});
