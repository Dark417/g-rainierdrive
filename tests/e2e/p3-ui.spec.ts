// Tasks P3-1..P3-3 e2e: wheel zoom, controls help (H), hide UI (U), and teleport menu (T) in the real shell.
import { expect, test } from '@playwright/test';

type RdUi = {
  scene(): string;
  state(): { roadName: string; inConstraint: boolean; pose: { position: { x: number; y: number; z: number } } };
  cameraZoom(): number;
  ui(): { hidden: boolean; helpOpen: boolean; teleportOpen: boolean };
};

test('P3 UI: wheel zoom, H help overlay, U hide UI, and T teleport menu work cleanly', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto('/?scene=corridor&tiles=off');
  await page.waitForFunction(() => (window as unknown as { __rd?: RdUi }).__rd?.scene() === 'corridor', undefined, { timeout: 60_000 });

  // Wheel zoom out then in
  const z0 = await page.evaluate(() => (window as unknown as { __rd: RdUi }).__rd.cameraZoom());
  expect(z0).toBeCloseTo(1, 2);
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, 400);
  const zOut = await page.evaluate(() => (window as unknown as { __rd: RdUi }).__rd.cameraZoom());
  expect(zOut).toBeGreaterThan(z0);
  await page.mouse.wheel(0, -800);
  const zIn = await page.evaluate(() => (window as unknown as { __rd: RdUi }).__rd.cameraZoom());
  expect(zIn).toBeLessThan(zOut);

  // H toggles help overlay
  await page.keyboard.press('KeyH');
  await expect(page.locator('#help-overlay')).toBeVisible();
  expect((await page.evaluate(() => (window as unknown as { __rd: RdUi }).__rd.ui())).helpOpen).toBe(true);

  // T switches to teleport menu, clicking Pike Place moves the car safely
  const before = await page.evaluate(() => (window as unknown as { __rd: RdUi }).__rd.state().pose.position);
  await page.keyboard.press('KeyT');
  await expect(page.locator('#help-overlay')).toBeHidden();
  await expect(page.locator('#teleport-menu')).toBeVisible();
  await page.locator('#teleport-menu [data-teleport="pikePlace"]').click();
  await expect(page.locator('#teleport-menu')).toBeHidden();
  const s = await page.evaluate(() => (window as unknown as { __rd: RdUi }).__rd.state());
  expect(s.inConstraint).toBe(true);
  expect(Math.hypot(s.pose.position.x - before.x, s.pose.position.z - before.z)).toBeGreaterThan(800);
  expect(s.roadName.trim().length).toBeGreaterThan(0);

  // U hides all UI and restores on second press
  await page.keyboard.press('KeyU');
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.locator('#minimap')).toBeHidden();
  await expect(page.locator('#attribution')).toBeHidden();
  await page.keyboard.press('KeyU');
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#minimap')).toBeVisible();
  expect(errors).toEqual([]);
});

test('wheel zoom: a line-mode notch (3 lines) zooms like a 100 px notch', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?scene=corridor&tiles=off');
  await page.waitForFunction(() => (window as unknown as { __rd?: RdUi }).__rd?.scene() === 'corridor', undefined, { timeout: 60_000 });
  const step = (deltaY: number, deltaMode: number) => page.evaluate(([dy, dm]) => {
    const rd = (window as unknown as { __rd: RdUi }).__rd;
    const z = rd.cameraZoom();
    document.querySelector('canvas')!.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, deltaMode: dm, bubbles: true, cancelable: true }));
    return rd.cameraZoom() / z;
  }, [deltaY, deltaMode] as const);
  const px = await step(100, 0);
  await step(-100, 0);
  const lines = await step(3, 1);
  expect(lines).toBeGreaterThan(1.05);
  expect(lines).toBeCloseTo(px, 3);
});
