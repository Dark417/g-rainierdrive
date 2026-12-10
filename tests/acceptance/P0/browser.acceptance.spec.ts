// P0 acceptance in a real page: drive by script and by keyboard, debug API, F9 report.
// (Requirements F2.1, design doc 4.9 window.__rd, 9.7.) Locked for implementers. Tiles stay off.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const root = resolve(__dirname, '../../..');
const URL = '/?scene=physics&tiles=off';

type Rd = {
  state(): { speed: number; fps: number; inConstraint: boolean; pose: { position: { x: number; y: number; z: number } } };
  input(i: object | null): void; pause(): void; step(n: number): void; resume(): void;
  teleport(p: string): void; scene(): string; report(note?: string): Promise<string>;
};
declare global { interface Window { __rd: Rd } }

async function open(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.__rd?.scene() === 'physics', undefined, { timeout: 60_000 });
  return errors;
}

test('the physics scene loads with a visible picture and no errors', async ({ page }) => {
  const errors = await open(page);
  await page.waitForTimeout(1000);
  const shot = await page.locator('canvas').first().screenshot();
  expect(shot.length).toBeGreaterThan(5000);          // a single-colour frame compresses to far less
  const s = await page.evaluate(() => window.__rd.state());
  expect(Number.isFinite(s.speed)).toBe(true);
  expect(s.inConstraint).toBe(true);
  expect(errors).toEqual([]);
});

test('a script can drive: pause, input, step', async ({ page }) => {
  const errors = await open(page);
  const s = await page.evaluate(() => {
    const rd = window.__rd;
    rd.pause();
    const z0 = rd.state().pose.position.z;
    rd.input({ throttle: 1 });
    rd.step(300);
    const out = { ...rd.state(), z0 };
    rd.input(null);
    return out;
  });
  expect(s.speed).toBeGreaterThan(5);
  expect(s.pose.position.z).toBeLessThan(s.z0 - 10);  // north = -z
  expect(errors).toEqual([]);
});

test('stepping while paused is deterministic across page loads', async ({ page }) => {
  const drive = async () => {
    await open(page);
    return page.evaluate(() => {
      const rd = window.__rd;
      rd.pause();
      rd.input({ throttle: 1, steer: 0.4 });
      rd.step(240);
      return rd.state().pose.position;
    });
  };
  const a = await drive();
  const b = await drive();
  expect(a).toEqual(b);
});

test('the keyboard drives the car: W accelerates (F2.1)', async ({ page }) => {
  await open(page);
  await page.locator('canvas').first().click();
  await page.keyboard.down('KeyW');
  await expect.poll(async () => page.evaluate(() => window.__rd.state().speed), { timeout: 60_000 }).toBeGreaterThan(2);
  await page.keyboard.up('KeyW');
});

test('teleport by name puts the car back at the centre', async ({ page }) => {
  await open(page);
  const p = await page.evaluate(() => {
    const rd = window.__rd;
    rd.pause();
    rd.input({ throttle: 1 });
    rd.step(300);
    rd.input({ throttle: 0 });
    rd.teleport('center');
    rd.step(60);
    return rd.state().pose.position;
  });
  expect(Math.hypot(p.x, p.z)).toBeLessThan(3);
});

test('rendering is capped at 30 fps by default', async ({ page }) => {
  await open(page);
  await page.waitForTimeout(4000);
  const fps = await page.evaluate(() => window.__rd.state().fps);
  expect(fps).toBeGreaterThan(0);
  expect(fps).toBeLessThanOrEqual(36);
});

test('report() and F9 write a screenshot, the state and a replay into debug/', async ({ page }) => {
  await open(page);
  const debugDir = join(root, 'debug');
  const list = () => (existsSync(debugDir) ? readdirSync(debugDir) : []);
  const before = new Set(list());

  await page.evaluate(() => { window.__rd.input({ throttle: 1 }); });
  await page.waitForTimeout(500);
  const returned = await page.evaluate(() => window.__rd.report('acceptance'));
  const dir = isAbsolute(returned) ? returned : join(root, returned);
  expect(existsSync(dir)).toBe(true);
  expect(statSync(join(dir, 'screenshot.png')).size).toBeGreaterThan(1000);
  expect(typeof JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8')).speed).toBe('number');
  const replay = JSON.parse(readFileSync(join(dir, 'replay.json'), 'utf8'));
  expect(Array.isArray(replay.inputs)).toBe(true);
  expect(replay.inputs.length).toBeGreaterThan(0);
  expect(readFileSync(join(dir, 'note.txt'), 'utf8')).toContain('acceptance');

  await page.waitForTimeout(1100);                    // directory names have one-second resolution
  const mid = new Set(list());
  await page.locator('canvas').first().click();
  await page.keyboard.press('F9');
  await expect.poll(() => list().filter((d) => !mid.has(d)).length, { timeout: 15_000 }).toBeGreaterThan(0);
  expect(list().filter((d) => !before.has(d)).length).toBeGreaterThanOrEqual(2);
});
