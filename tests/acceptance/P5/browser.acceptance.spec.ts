// P5 acceptance (browser): Car & start menu lets the player select all 6 models, switch colors, and teleport to start
// spots with 0 errors and identical replay trajectory (F1.4, F9.1-F9.3). Locked for implementers.
import { expect, test } from '@playwright/test';

const URL = '/?scene=city&tiles=off';
const REQUIRED_IDS = [
  'toyota-camry',
  'toyota-rav4',
  'toyota-4runner',
  'toyota-highlander',
  'toyota-tacoma',
  'toyota-tundra',
  'subaru-ascent',
  'tesla-model-y',
  'tesla-cybertruck',
];

type RdP5 = {
  scene(): string;
  pause(): void;
  step(n: number): void;
  state(): { pose: { position: { x: number; y: number; z: number } }; roadName: string; inConstraint: boolean };
  vehicle(): { id: string; brand: string; model: string; body: string; color: string };
  setVehicle(id: string, color?: string): void;
  ui(): { hidden: boolean; helpOpen: boolean; teleportOpen: boolean; carMenuOpen?: boolean };
};
declare global { interface Window { __rd: RdP5 } }

test('car & start menu supports all 6 models, color switching, start spot selection, and 0 errors (F1.4, F9.1-F9.2)', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(URL);
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });

  // Open car menu with C
  await page.keyboard.press('KeyC');
  await expect(page.locator('#car-menu')).toBeVisible();
  expect((await page.evaluate(() => window.__rd.ui())).carMenuOpen).toBe(true);

  // Every required model button is present and selectable
  for (const id of REQUIRED_IDS) {
    const btn = page.locator(`#car-menu [data-car-id="${id}"]`);
    await expect(btn, `car button ${id}`).toBeVisible();
    await btn.click();
    const cur = await page.evaluate(() => window.__rd.vehicle());
    expect(cur.id).toBe(id);
  }

  // Color swatches work and change the active vehicle color
  const swatches = page.locator('#car-menu [data-car-color]');
  const count = await swatches.count();
  expect(count).toBeGreaterThanOrEqual(3);
  const targetColor = await swatches.nth(2).getAttribute('data-car-color');
  await swatches.nth(2).click();
  const afterColor = await page.evaluate(() => window.__rd.vehicle());
  expect(afterColor.color.toLowerCase()).toBe(targetColor!.toLowerCase());

  // Picking a start spot inside the car menu teleports cleanly and closes menu on Drive
  const beforePos = (await page.evaluate(() => window.__rd.state())).pose.position;
  await page.locator('#car-menu [data-start-spot="seatac"]').click();
  await page.locator('#car-menu [data-car-drive]').click();
  await expect(page.locator('#car-menu')).toBeHidden();

  const afterState = await page.evaluate(() => window.__rd.state());
  const moved = Math.hypot(afterState.pose.position.x - beforePos.x, afterState.pose.position.z - beforePos.z);
  expect(moved).toBeGreaterThan(5_000);
  expect(afterState.inConstraint).toBe(true);

  expect(errors).toEqual([]);
});
