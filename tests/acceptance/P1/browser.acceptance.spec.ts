// P1 acceptance in a real page: the corridor scene, HUD, reset, teleport by lat/lon, autopilot.
// (Requirements F1.2, F2.6, F5.x, F6.1, F6.2; Roadmap P1.) Locked for implementers. Tiles stay off.
import { expect, test, type Page } from '@playwright/test';

const URL = '/?scene=corridor&tiles=off';

type State = {
  speed: number; upright: number; inConstraint: boolean; roadName: string;
  pose: { position: { x: number; y: number; z: number } };
};
type Rd = {
  state(): State; input(i: object | null): void; pause(): void; step(n: number): void; resume(): void;
  teleport(p: string | { lat: number; lon: number }): void; autopilot(route: string | null): void; scene(): string;
};
declare global { interface Window { __rd: Rd } }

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

test('the corridor scene loads in under 5 s with a picture, on a named road, and talks to nobody but localhost', async ({ page }) => {
  const t0 = Date.now();
  const { errors, foreign } = await open(page);
  expect(Date.now() - t0).toBeLessThan(5000);
  await page.waitForTimeout(800);
  expect((await page.locator('canvas').screenshot()).length).toBeGreaterThan(5000);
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
  await expect(hud).toContainText(road);
  await page.evaluate(() => { window.__rd.pause(); window.__rd.input({ throttle: 1 }); window.__rd.step(240); window.__rd.resume(); });
  await page.waitForTimeout(600);
  const text = (await hud.textContent()) ?? '';
  const mph = Number(/(\d+)\s*mph/.exec(text)?.[1]);
  const speed = await page.evaluate(() => window.__rd.state().speed);
  expect(mph).toBeGreaterThan(3);
  expect(Math.abs(mph - Math.abs(speed) * 2.23694)).toBeLessThan(8);
});

test('teleport by lat/lon lands on the road at I-5 and at SeaTac, with the right road names', async ({ page }) => {
  await open(page);
  const i5 = await page.evaluate(() => {
    window.__rd.pause();
    window.__rd.teleport({ lat: 47.55, lon: -122.3205 });
    window.__rd.input({});
    window.__rd.step(120);
    return window.__rd.state();
  });
  expect(i5.inConstraint).toBe(true);
  expect(i5.upright).toBeGreaterThan(0.9);
  expect(i5.roadName).toMatch(/I.?5/);
  const seatac = await page.evaluate(() => {
    window.__rd.teleport('seatac');
    window.__rd.step(120);
    return window.__rd.state();
  });
  expect(seatac.inConstraint).toBe(true);
  expect(seatac.pose.position.z).toBeGreaterThan(15_000); // SeaTac is about 20 km south of the Space Needle
});

test('R puts the car back on the road after it was flipped (F2.6)', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { window.__rd.input({ throttle: 1 }); });
  await page.waitForTimeout(1500);
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(1200);
  const s = await page.evaluate(() => window.__rd.state());
  expect(s.inConstraint).toBe(true);
  expect(s.upright).toBeGreaterThan(0.95);
});

test('the autopilot follows the loop from three places and never leaves the road', async ({ page }) => {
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
