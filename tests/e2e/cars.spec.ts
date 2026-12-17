// P5-4: car menu basics on the city scene (headless Chromium, tiles off).
import { expect, test } from '@playwright/test';
import { PLAYER_VEHICLES } from '../../src/games/rainier-drive/cars';

test('C toggles the car menu, Esc closes it, setVehicle and persistence work', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  expect((await page.evaluate(() => window.__rd.vehicle())).id).toBe('toyota-camry');
  await page.keyboard.press('KeyC');
  await expect(page.locator('#car-menu')).toBeVisible();
  await page.keyboard.press('KeyH');
  await expect(page.locator('#car-menu')).toBeHidden();
  await expect(page.locator('#help-overlay')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyC');
  await page.keyboard.press('Escape');
  await expect(page.locator('#car-menu')).toBeHidden();
  await page.evaluate(() => window.__rd.setVehicle('tesla-model-y', '#ffffff'));
  expect(await page.evaluate(() => window.__rd.vehicle())).toMatchObject({ id: 'tesla-model-y', color: '#ffffff' });
  await expect(page.evaluate(() => window.__rd.setVehicle('nope'))).rejects.toThrow();
  await page.reload();
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  expect((await page.evaluate(() => window.__rd.vehicle())).id).toBe('tesla-model-y');
  expect(errors).toEqual([]);
});

// PR #12 review (P5): `?menu=1` opens the car menu at load.
test('?menu=1 starts with the car menu open', async ({ page }) => {
  await page.goto('/?scene=city&tiles=off&menu=1');
  test.setTimeout(180_000);
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  await expect(page.locator('#car-menu')).toBeVisible();
});

// PR #12 review (P3): the physics scene offers no destination it cannot reach.
test('physics scene: T opens nothing, the car menu lists no start spot', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?scene=physics&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'physics', undefined, { timeout: 60_000 });
  await page.keyboard.press('KeyT');
  await expect(page.locator('#teleport-menu')).toBeHidden();
  await expect(page.locator('#teleport-menu [data-teleport]')).toHaveCount(0);
  await page.keyboard.press('KeyC');
  await expect(page.locator('#car-menu')).toBeVisible();
  await expect(page.locator('#car-menu [data-start-spot]')).toHaveCount(0);
});

// PR #12 review (P3): C brings hidden UI back; the menu fits a small window; T lists the statewide teleports.
test('corridor scene: C after U opens the car menu, Drive is clickable at 360 x 320', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 360, height: 320 });
  await page.goto('/?scene=corridor&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'corridor', undefined, { timeout: 60_000 });
  await page.keyboard.press('KeyU');
  await page.keyboard.press('KeyC');
  await expect(page.locator('#car-menu')).toBeVisible();
  await page.locator('#car-menu [data-start-spot="seatac"]').click();
  const before = await page.evaluate(() => window.__rd.state().pose.position);
  await page.locator('#car-menu [data-car-drive]').click(); // a real click: fails when the button is out of view
  await expect(page.locator('#car-menu')).toBeHidden();
  const after = await page.evaluate(() => window.__rd.state().pose.position);
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(1000);
});

test('city scene: T lists the statewide teleports and Portland moves the car there', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  await page.keyboard.press('KeyT');
  await expect(page.locator('#teleport-menu [data-teleport]')).toHaveCount(20 + 3); // and the three launch places (P12)
  await page.locator('#teleport-menu [data-teleport="portland"]').click();
  await expect(page.locator('#teleport-menu')).toBeHidden();
  const s = await page.evaluate(() => window.__rd.state());
  expect(s.inConstraint).toBe(true);
  expect(Math.hypot(s.pose.position.x, s.pose.position.z)).toBeGreaterThan(200_000);
});

// Review PR #18, findings 4 and 6: the motorcycle picked with the mouse, and the menu after a replay with another vehicle.
test('C menu: a click on the motorcycle rides it; after a replay with a car the menu shows and keeps that car', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?scene=physics&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'physics', undefined, { timeout: 60_000 });
  const lean = () => page.evaluate(() => 'lean' in window.__rd.state()); // only the motorcycle's physics has one
  expect(await lean()).toBe(false);
  await page.keyboard.press('KeyC');
  await page.locator('#car-menu [data-car-id]', { hasText: 'motorcycle' }).click();
  expect(await page.evaluate(() => window.__rd.vehicle().body)).toBe('motorcycle');
  expect(await lean()).toBe(true);
  await page.keyboard.press('Escape');

  await page.evaluate(() => {
    window.__rd.pause();
    const none = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
    window.__rd.replay({ seed: 0, scene: 'physics', spawn: window.__rd.state().pose, inputs: [none], vehicle: { id: 'tesla-model-y', body: 'suv', visualSize: [1.92, 1.62, 4.75], color: 0xa61c24 } });
  });
  expect(await page.evaluate(() => window.__rd.vehicle())).toMatchObject({ id: 'tesla-model-y', body: 'suv', color: '#a61c24' });
  await page.keyboard.press('KeyC');
  // what the menu shows, before a click: the replay's car and its colour marked, and that car's colours
  const marked = (attr: string) => page.locator(`#car-menu [${attr}]`).evaluateAll((els, a) => els.filter((e) => (e as HTMLElement).style.outlineStyle === 'solid').map((e) => e.getAttribute(a)), attr);
  expect(await marked('data-car-id')).toEqual(['tesla-model-y']);
  expect(await marked('data-car-color')).toEqual(['#a61c24']);
  const colours = await page.locator('#car-menu [data-car-color]').evaluateAll((els) => els.map((e) => e.getAttribute('data-car-color')));
  expect(colours).toEqual(PLAYER_VEHICLES.find((c) => c.id === 'tesla-model-y')!.colors);
  await page.locator('#car-menu [data-car-color]').last().click();
  expect(await page.evaluate(() => window.__rd.vehicle().id)).toBe('tesla-model-y');
  expect(await lean()).toBe(false);
});
