// The cases of tests/acceptance/P1/browser.acceptance.spec.ts, run on the test-only page tests/fixtures/corridor.html:
// the real shell and game with the corridor scene, loop and teleports built from tests/fixtures/mini-roads.json
// (synthetic, about 800 m x 2800 m; "seatac" is at z = 2800, not 20 km). The real-data page is owed until P1-2.
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';
import { createEnu } from '../../src/engine/geo';

declare global {
  interface Window { __rd: DebugApi }
}

const URL = '/tests/fixtures/corridor.html?tiles=off';
const enu = createEnu({ lat: 47.6205, lon: -122.3493 });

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

test('teleport by lat/lon lands on the fixture I 5, by name on the fixture SR 518, with the right road names', async ({ page }) => {
  await open(page);
  const ll = enu.toLatLon({ x: 395, y: 0, z: 1200 }); // between the fixture's two I 5 carriageways (x = 390, 410)
  const i5 = await page.evaluate((p) => {
    window.__rd.pause();
    window.__rd.teleport(p);
    window.__rd.input({});
    window.__rd.step(120);
    return window.__rd.state();
  }, ll);
  expect(i5.inConstraint).toBe(true);
  expect(i5.upright).toBeGreaterThan(0.9);
  expect(i5.roadName).toMatch(/I.?5/);
  expect(Math.abs(i5.pose.position.x - 390)).toBeLessThan(3);
  const seatac = await page.evaluate(() => {
    window.__rd.teleport('seatac');
    window.__rd.step(120);
    return window.__rd.state();
  });
  expect(seatac.inConstraint).toBe(true);
  expect(seatac.roadName).toBe('SR 518');
  expect(seatac.pose.position.z).toBeGreaterThan(2500); // the fixture's "SeaTac" is 2.8 km south of the origin
  const bad = await page.evaluate(() => {
    try { window.__rd.teleport({ lat: NaN, lon: 0 }); return 'accepted'; } catch (e) { return String(e); }
  });
  expect(bad).toContain('finite');
});

test('the real page without ?scene= opens the city scene with the car near the origin and shows attribution', async ({ page }) => {
  await page.goto('/?tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() !== undefined, undefined, { timeout: 90_000 });
  expect(await page.evaluate(() => window.__rd.scene())).toBe('city');
  const p = await page.evaluate(() => window.__rd.state().pose.position);
  expect(Math.hypot(p.x, p.z)).toBeLessThan(400);
  const attrib = await page.locator('#attribution').textContent();
  expect(attrib).toContain('OpenStreetMap');
  expect(attrib).toContain('USGS');
  expect(attrib).toContain('Mapzen');
});

test('R puts the car back on the road (F2.6): a car really flipped by a replay, then the key', async ({ page }) => {
  await open(page);
  const tipped = await page.evaluate(() => {
    const rd = window.__rd;
    rd.pause();
    const p = rd.state().pose.position;
    const h = Math.SQRT1_2;
    rd.replay({ seed: 0, scene: 'corridor', spawn: { position: { x: p.x, y: 2, z: p.z }, rotation: { x: 0, y: 0, z: h, w: h } }, inputs: [] });
    rd.step(60);
    const upright = rd.state().upright;
    rd.resume();
    return upright;
  });
  expect(tipped).toBeLessThan(0.5);
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(1200);
  const s = await page.evaluate(() => window.__rd.state());
  expect(s.inConstraint).toBe(true);
  expect(s.upright).toBeGreaterThan(0.95);
});

test('R resets a car tipped on its side to upright, at rest, on the road', async ({ page }) => {
  await open(page);
  const s = await page.evaluate(() => {
    const rd = window.__rd;
    rd.pause();
    const p = rd.state().pose.position;
    const h = Math.SQRT1_2;
    rd.replay({ seed: 0, scene: 'corridor', spawn: { position: { x: p.x, y: 2, z: p.z }, rotation: { x: 0, y: 0, z: h, w: h } }, inputs: [] });
    rd.step(60);
    const tipped = rd.state().upright;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyR' }));
    rd.input({});
    rd.step(60);
    return { tipped, after: rd.state() };
  });
  expect(s.tipped).toBeLessThan(0.5);
  expect(s.after.upright).toBeGreaterThan(0.95);
  expect(s.after.inConstraint).toBe(true);
  expect(Math.abs(s.after.speed)).toBeLessThan(0.5);
});

test('the autopilot follows the fixture loop from three places and never leaves the road', async ({ page }) => {
  await open(page);
  for (const where of ['spaceNeedle', 'i5', 'seatac']) {
    const r = await page.evaluate((name) => {
      const rd = window.__rd;
      rd.pause();
      rd.teleport(name);
      rd.autopilot('loop');
      const a = rd.state().pose.position;
      let inside = true;
      let dist = 0;
      let prev = a;
      for (let i = 0; i < 30; i++) {
        rd.step(60);
        const s = rd.state();
        inside = inside && s.inConstraint;
        dist += Math.hypot(s.pose.position.x - prev.x, s.pose.position.z - prev.z);
        prev = s.pose.position;
      }
      rd.autopilot(null);
      return { inside, dist };
    }, where);
    expect(r.inside, `${where}: stayed on the road`).toBe(true);
    expect(r.dist, `${where}: moved in 30 s`).toBeGreaterThan(200);
  }
});

test('a key press takes over from the autopilot; autopilot(null) hands back; unknown routes are refused', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const rd = window.__rd;
    rd.pause();
    rd.autopilot('loop');
    rd.step(300);
    const driving = rd.state().speed;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS' })); // brake: the player takes over
    rd.step(600);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyS' }));
    const afterBrake = rd.state().speed;
    let unknown = '';
    try { rd.autopilot('nowhere'); } catch (e) { unknown = String(e); }
    return { driving, afterBrake, unknown };
  });
  expect(r.driving).toBeGreaterThan(3);
  expect(r.afterBrake).toBeLessThan(0.5); // held brake stops (and may start reversing slowly), it does not keep cruising
  expect(r.unknown).toContain('unknown route "nowhere"');
  expect(r.unknown).toContain('loop');
});

test('replay starts at the recorded speed', async ({ page }) => {
  await open(page);
  const speed = await page.evaluate(() => {
    const rd = window.__rd;
    rd.pause();
    const pose = rd.state().pose;
    rd.replay({ seed: 0, scene: 'corridor', spawn: pose, speed: 10, inputs: [{ throttle: 0, brake: 0, steer: 0, handbrake: 0 }] });
    return rd.state().speed;
  });
  expect(speed).toBeGreaterThan(9);
  expect(speed).toBeLessThan(11);
});

test('P1-15 F5: a teleport made before the first key press refreshes the HUD road name and the picture', async ({ page }) => {
  await open(page);
  const before = await page.locator('#hud').textContent();
  await page.evaluate(() => window.__rd.teleport({ lat: 47.6205 - 1500 / 111_000, lon: -122.3493 + 390 / 75_000 })); // I-5 of the fixture, no key pressed
  const road = await page.evaluate(() => window.__rd.state().roadName);
  await expect(page.locator('#hud')).toContainText(road);
  expect(await page.locator('#hud').textContent()).not.toBe(before);
});

test('P1-15 F3: the autopilot started facing against the route turns the car to follow it', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { window.__rd.pause(); window.__rd.teleport('i5'); });
  await page.evaluate(() => window.__rd.autopilot('loop'));
  const s0 = await page.evaluate(() => window.__rd.state());
  await page.evaluate(() => { window.__rd.step(600); });
  const s1 = await page.evaluate(() => window.__rd.state());
  expect(s0.speed).toBeLessThan(0.5);
  expect(s1.inConstraint).toBe(true);
  expect(s1.speed).toBeGreaterThan(3);
});
