// P3 acceptance (browser): wheel zoom, teleport menu (Space Needle, Pike Place, Stadiums, SeaTac) with readable
// street signs at every spot, landmark labels, controls help (H), and hide UI (U).
// Runs with ?scene=city&tiles=off so it works deterministically with or without data/cache. Locked for implementers.
import { expect, test, type Page } from '@playwright/test';

const URL = '/?scene=city&tiles=off';

type RdP3 = {
  scene(): string;
  state(): { roadName: string; inConstraint: boolean; pose: { position: { x: number; y: number; z: number } } };
  cameraZoom(): number;
  ui(): { hidden: boolean; helpOpen: boolean; teleportOpen: boolean };
  signs(): { street: string[]; landmarks: string[] };
};
declare global { interface Window { __rd: RdP3 } }

async function open(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  return errors;
}

test('wheel zoom, controls help (H), and hide UI (U) work cleanly with zero errors (F1.5, F3.4, F6.6)', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await open(page);

  // Wheel zoom out then in
  const z0 = await page.evaluate(() => window.__rd.cameraZoom());
  expect(z0).toBeCloseTo(1, 2);
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, 400);
  const zOut = await page.evaluate(() => window.__rd.cameraZoom());
  expect(zOut).toBeGreaterThan(z0);
  await page.mouse.wheel(0, -800);
  const zIn = await page.evaluate(() => window.__rd.cameraZoom());
  expect(zIn).toBeLessThan(zOut);

  // Controls help overlay (H)
  await page.keyboard.press('KeyH');
  await expect(page.locator('#help-overlay')).toBeVisible();
  expect((await page.evaluate(() => window.__rd.ui())).helpOpen).toBe(true);
  await expect(page.locator('#help-overlay')).toContainText('Teleport');

  // Hide all UI (U)
  await page.keyboard.press('KeyU');
  expect((await page.evaluate(() => window.__rd.ui())).hidden).toBe(true);
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.locator('#help-overlay')).toBeHidden();

  // Restore UI (U)
  await page.keyboard.press('KeyU');
  expect((await page.evaluate(() => window.__rd.ui())).hidden).toBe(false);
  await expect(page.locator('#hud')).toBeVisible();
  expect(errors).toEqual([]);
});

test('teleport menu (T) moves to Space Needle, Pike Place, Stadiums, and SeaTac with readable street signs and landmark labels (F6.4, F6.5, F7.1, F7.2)', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await open(page);

  const spots = [
    { id: 'spaceNeedle', label: 'Space Needle', expectLandmark: 'Space Needle' },
    { id: 'pikePlace', label: 'Pike Place', expectLandmark: 'Pike Place Market' },
    { id: 'stadiums', label: 'Stadiums', expectLandmark: 'Lumen Field' },
    { id: 'seatac', label: 'SeaTac', expectLandmark: 'SeaTac Airport' },
  ];

  for (const spot of spots) {
    await page.keyboard.press('KeyT');
    await expect(page.locator('#teleport-menu')).toBeVisible();
    await page.locator(`#teleport-menu [data-teleport="${spot.id}"]`).click();
    await expect(page.locator('#teleport-menu')).toBeHidden();
    await page.waitForTimeout(300);

    const state = await page.evaluate(() => window.__rd.state());
    expect(state.inConstraint, `${spot.id} inConstraint`).toBe(true);
    expect(state.roadName.trim().length, `${spot.id} roadName`).toBeGreaterThan(0);

    const signs = await page.evaluate(() => window.__rd.signs());
    expect(signs.street.length, `${spot.id} nearby street signs`).toBeGreaterThan(0);
    expect(signs.landmarks, `${spot.id} nearby landmark label`).toContain(spot.expectLandmark);
  }

  expect(errors).toEqual([]);
});
