// P8 acceptance (browser): Two-state #bigmap (M) teleports to Oregon destinations (Portland, Crater Lake > 1,700 m)
// with floating origin shifts and 0 console errors (F7.3, F10.5, F10.7). Locked for implementers.
import { expect, test } from '@playwright/test';

const URL = '/?scene=city&tiles=off';

type RdP8 = {
  scene(): string;
  state(): { pose: { position: { x: number; y: number; z: number } }; roadName: string; inConstraint: boolean };
  chunks(): { loaded: number; total: number; originShifts: number; origin: { x: number; y: number; z: number } };
};
declare global { interface Window { __rd: RdP8 } }

test('two-state map teleports to Portland and Crater Lake (>1,700 m) with 0 errors (F7.3, F10.5, F10.7)', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(URL);
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });

  const startPos = (await page.evaluate(() => window.__rd.state())).pose.position;

  // Teleport to Portland via #bigmap
  await page.keyboard.press('KeyM');
  const portlandBtn = page.locator('#bigmap [data-map-city="portland"]');
  await expect(portlandBtn).toBeVisible();
  await portlandBtn.click();
  await expect(page.locator('#bigmap')).toBeHidden();

  const atPortland = await page.evaluate(() => window.__rd.state());
  expect(Math.hypot(atPortland.pose.position.x - startPos.x, atPortland.pose.position.z - startPos.z)).toBeGreaterThan(200_000);
  expect(atPortland.inConstraint).toBe(true);

  // Teleport to Crater Lake via #bigmap
  await page.keyboard.press('KeyM');
  const craterBtn = page.locator('#bigmap [data-map-city="craterLake"]');
  await expect(craterBtn).toBeVisible();
  await craterBtn.click();
  await expect(page.locator('#bigmap')).toBeHidden();

  const atCrater = await page.evaluate(() => window.__rd.state());
  expect(atCrater.pose.position.y).toBeGreaterThan(1_700);
  expect(atCrater.inConstraint).toBe(true);
  expect((await page.evaluate(() => window.__rd.chunks())).originShifts).toBeGreaterThanOrEqual(2);

  expect(errors).toEqual([]);
});
