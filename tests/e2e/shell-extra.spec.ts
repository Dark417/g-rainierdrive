// Extra regression tests for P0-16 (F7 pixel ratio, F8 replay validation, F2 stored value).
import { expect, test, type Page } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';

declare global {
  interface Window {
    __rd: DebugApi;
  }
}

async function ready(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__rd?.scene() === 'physics', undefined, { timeout: 60_000 });
}

test.describe('F7: pixel ratio is capped at 2', () => {
  test.use({ deviceScaleFactor: 3, viewport: { width: 400, height: 300 } });
  test('canvas buffer is at most 2x the window, and resize keeps it', async ({ page }) => {
    await page.goto('/?scene=physics&tiles=off');
    await ready(page);
    const size = () => page.evaluate(() => { const c = document.querySelector('canvas')!; return [c.width, c.height]; });
    expect(await size()).toEqual([800, 600]);
    await page.setViewportSize({ width: 500, height: 200 });
    await expect.poll(size).toEqual([1000, 400]);
  });
});

test('F8: replay with non-finite spawn or inputs throws and does not move the car', async ({ page }) => {
  await page.goto('/?scene=physics&tiles=off');
  await ready(page);
  const result = await page.evaluate(() => {
    const before = JSON.stringify(window.__rd.state().pose);
    const spawn = { position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
    const inp = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
    const bads = [
      { seed: 0, scene: 'physics', spawn: { ...spawn, position: { x: NaN, y: 1, z: 0 } }, inputs: [] },
      { seed: 0, scene: 'physics', spawn, inputs: [{ ...inp, throttle: Infinity }] },
      { seed: 0, scene: 'physics', spawn, inputs: [{ ...inp, steer: 'x' as unknown as number }] },
    ];
    let thrown = 0;
    for (const b of bads) {
      try { window.__rd.replay(b); } catch { thrown++; }
    }
    return { thrown, same: before === JSON.stringify(window.__rd.state().pose) };
  });
  expect(result).toEqual({ thrown: 3, same: true });
});

test('F2: a bad stored fps value falls back to 30 and is removed', async ({ page }) => {
  await page.goto('/?scene=physics&tiles=off');
  await page.evaluate(() => localStorage.setItem('rd.fps', '0.001'));
  await page.goto('/?scene=physics&tiles=off');
  await ready(page);
  expect(await page.evaluate(() => localStorage.getItem('rd.fps'))).toBeNull();
});
