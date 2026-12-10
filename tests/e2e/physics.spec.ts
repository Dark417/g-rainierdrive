import { expect, test, type Page } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';

declare global {
  interface Window {
    __rd: DebugApi;
  }
}

async function open(page: Page, query = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`/?scene=physics&tiles=off${query}`);
  await page.waitForFunction(() => window.__rd?.scene() === 'physics', undefined, { timeout: 60_000 });
  return errors;
}

test('loads without errors and the picture is not one flat colour', async ({ page }) => {
  const errors = await open(page);
  await page.waitForTimeout(1000);
  const shot = await page.locator('canvas').screenshot();
  expect(shot.length).toBeGreaterThan(5000);
  expect(errors).toEqual([]);
});

test('holding W drives the car north (keyboard works after input(null))', async ({ page }) => {
  await open(page);
  const z0 = await page.evaluate(() => {
    window.__rd.input({ throttle: 0 });
    window.__rd.input(null);
    return window.__rd.state().pose.position.z;
  });
  await page.locator('canvas').click();
  await page.keyboard.down('KeyW');
  await expect.poll(() => page.evaluate(() => window.__rd.state().speed), { timeout: 30_000 }).toBeGreaterThan(2);
  await expect.poll(() => page.evaluate(() => window.__rd.state().pose.position.z), { timeout: 30_000 }).toBeLessThan(z0 - 1);
  await page.keyboard.up('KeyW');
});

test('paused: input + step(300) accelerates; teleport("center") returns to the middle', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const rd = window.__rd;
    rd.pause();
    rd.input({ throttle: 1 });
    rd.step(300);
    const driven = rd.state();
    rd.input(null);
    rd.teleport('center');
    rd.step(60);
    return { driven, back: rd.state() };
  });
  expect(r.driven.speed).toBeGreaterThan(5);
  expect(r.driven.pose.position.z).toBeLessThan(-10);
  expect(Math.hypot(r.back.pose.position.x, r.back.pose.position.z)).toBeLessThan(3);
  expect(Math.abs(r.back.speed)).toBeLessThan(1);
});

test('teleport rejects names the scene does not provide; lat/lon waits for P1', async ({ page }) => {
  await open(page);
  const msgs = await page.evaluate(() => {
    const attempt = (p: string | { lat: number; lon: number }) => {
      try {
        window.__rd.teleport(p);
        return 'accepted';
      } catch (e) {
        return String(e);
      }
    };
    return [attempt('nowhere'), attempt('toString'), attempt({ lat: 47.6, lon: -122.3 })];
  });
  expect(msgs[0]).toContain('unknown pose "nowhere"');
  expect(msgs[0]).toContain('center');
  expect(msgs[1]).toContain('unknown pose');
  expect(msgs[2]).toContain('P1');
});

test('paused: real-time frames never step physics', async ({ page }) => {
  await open(page);
  const [a, b] = await page.evaluate(async () => {
    const rd = window.__rd;
    rd.pause();
    rd.input({ throttle: 1 });
    const a = rd.state().pose.position.z;
    await new Promise((r) => setTimeout(r, 500));
    return [a, rd.state().pose.position.z];
  });
  expect(b).toBe(a);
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

test('replaying the same recording twice ends in the same place', async ({ page }) => {
  await open(page);
  const [a, b] = await page.evaluate(() => {
    const rd = window.__rd;
    rd.pause();
    const inputs = Array.from({ length: 300 }, (_, i) => ({
      throttle: i < 200 ? 1 : 0,
      brake: i < 200 ? 0 : 1,
      steer: i % 100 < 50 ? 0.3 : -0.3,
      handbrake: 0,
    }));
    const rec = { seed: 0, scene: 'physics', spawn: { position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, inputs };
    rd.replay(rec);
    const a = rd.state().pose.position;
    rd.replay(rec);
    return [a, rd.state().pose.position];
  });
  expect(a.z).toBeLessThan(-5);
  expect(b).toEqual(a);
});

test('rendering is capped at 30 fps by default and ?fps= changes it', async ({ page }) => {
  await open(page);
  await page.waitForTimeout(3000);
  const fps = await page.evaluate(() => window.__rd.state().fps);
  console.log(`measured default fps: ${fps.toFixed(1)}`);
  expect(fps).toBeGreaterThan(0);
  expect(fps).toBeLessThanOrEqual(36);

  await open(page, '&fps=10');
  await page.waitForTimeout(3000);
  const slow = await page.evaluate(() => window.__rd.state().fps);
  console.log(`measured ?fps=10: ${slow.toFixed(1)}`);
  expect(slow).toBeGreaterThan(0);
  expect(slow).toBeLessThanOrEqual(12);
});
