// Regression tests for the phase-end play-test (reports/playtest/261209-2334/Playtester.md). Written by the planner.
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

// F1 (S2): the canvas sat 32 px down the page, and Space (handbrake) scrolled the page.
test('F1: the canvas fills the window and the page cannot scroll', async ({ page }) => {
  await page.goto('/?scene=physics&tiles=off');
  await ready(page);
  const layout = await page.evaluate(() => {
    const r = document.querySelector('canvas')!.getBoundingClientRect();
    return { top: r.top, left: r.left, w: r.width, h: r.height, iw: innerWidth, ih: innerHeight,
      scrollH: document.documentElement.scrollHeight };
  });
  expect(layout.top).toBe(0);
  expect(layout.left).toBe(0);
  expect(layout.w).toBe(layout.iw);
  expect(layout.h).toBe(layout.ih);
  expect(layout.scrollH).toBeLessThanOrEqual(layout.ih);
});

test('F1: Space, arrow keys and PageDown do not scroll the page while driving', async ({ page }) => {
  await page.goto('/?scene=physics&tiles=off');
  await ready(page);
  await page.keyboard.down('KeyW');
  for (const key of ['Space', 'ArrowDown', 'PageDown', 'End']) await page.keyboard.press(key);
  await page.keyboard.up('KeyW');
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

// F2 (S3): ?fps=0.001 gave a black screen and was remembered, so later plain loads stayed black.
test('F2: a tiny or junk ?fps= value is not applied and not remembered', async ({ page }) => {
  for (const bad of ['0.001', '0.5', '-5', 'abc', '100000']) {
    await page.goto(`/?scene=physics&tiles=off&fps=${bad}`);
    await ready(page);
  }
  await page.goto('/?scene=physics&tiles=off');
  await ready(page);
  await page.evaluate(() => window.__rd.resume());
  await page.waitForTimeout(2500);
  const fps = await page.evaluate(() => window.__rd.state().fps);
  expect(fps).toBeGreaterThan(5);
  expect(fps).toBeLessThanOrEqual(36);
});

// F4 (S3): ?scene=__proto__ gave a blank page and a TypeError instead of the "Unknown scene" message.
for (const name of ['__proto__', 'constructor', 'toString']) {
  test(`F4: ?scene=${name} shows the unknown-scene message`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`/?scene=${name}&tiles=off`);
    await expect(page.locator('#error')).toContainText('Unknown scene');
    expect(errors).toEqual([]);
  });
}

// F5 (S3): report() right after __rd appeared saved a blank, transparent PNG.
test('F5: a report taken immediately after load has a real picture', async ({ page }) => {
  await page.goto('/?scene=physics&tiles=off');
  await ready(page);
  const dir = await page.evaluate(() => window.__rd.report('regression F5'));
  const fs = await import('node:fs');
  const path = await import('node:path');
  const abs = path.isAbsolute(dir) ? dir : path.resolve(process.cwd(), dir);
  try {
    expect(fs.statSync(path.join(abs, 'screenshot.png')).size).toBeGreaterThan(5000);
  } finally {
    fs.rmSync(abs, { recursive: true, force: true });
  }
});
