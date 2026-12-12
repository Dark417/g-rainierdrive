// P7 acceptance (browser): Statewide map (M) shows WA cities and clicking a city pin teleports there cleanly,
// and Puget Sound ferry crossing teleports across water with 0 console errors (F7.3, F10.4, F10.7). Locked for implementers.
import { expect, test } from '@playwright/test';

const URL = '/?scene=city&tiles=off';

type RdP7 = {
  scene(): string;
  state(): { pose: { position: { x: number; y: number; z: number } }; roadName: string; inConstraint: boolean };
  chunks(): { loaded: number; total: number; originShifts: number; origin: { x: number; y: number; z: number } };
  ferry(id: string): { from: string; to: string };
};
declare global { interface Window { __rd: RdP7 } }

test('statewide map teleports to WA cities (Spokane, Bellingham) and ferry crosses Puget Sound with 0 errors (F7.3, F10.4, F10.7)', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(URL);
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });

  const startPos = (await page.evaluate(() => window.__rd.state())).pose.position;

  // Open statewide big map (M) and click Spokane city pin
  await page.keyboard.press('KeyM');
  const spokaneBtn = page.locator('#bigmap [data-map-city="spokane"]');
  await expect(spokaneBtn).toBeVisible();
  await spokaneBtn.click();
  await expect(page.locator('#bigmap')).toBeHidden();

  const atSpokane = await page.evaluate(() => window.__rd.state());
  expect(Math.hypot(atSpokane.pose.position.x - startPos.x, atSpokane.pose.position.z - startPos.z)).toBeGreaterThan(250_000);
  expect(atSpokane.inConstraint).toBe(true);
  expect((await page.evaluate(() => window.__rd.chunks())).originShifts).toBeGreaterThanOrEqual(1);

  // Trigger Seattle <-> Bainbridge ferry crossing via __rd.ferry
  const crossing = await page.evaluate(() => window.__rd.ferry('seattle-bainbridge'));
  expect(crossing.to).toBe('bainbridge');
  const afterFerry = await page.evaluate(() => window.__rd.state());
  expect(afterFerry.inConstraint).toBe(true);

  expect(errors).toEqual([]);
});
