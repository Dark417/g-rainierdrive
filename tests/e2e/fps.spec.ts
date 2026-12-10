// Regression for evaluator finding B1 (reports/eval/P0.md): the 30 fps cap rendered at about 22 fps.
import { expect, test, type Page } from '@playwright/test';
import type { DebugApi } from '../../src/engine/core';

declare global {
  interface Window {
    __rd: DebugApi;
  }
}

async function measure(page: Page, query: string): Promise<{ fps: number; p95: number }> {
  await page.goto(`/?scene=physics&tiles=off${query}`);
  await page.waitForFunction(() => window.__rd?.scene() === 'physics', undefined, { timeout: 60_000 });
  await page.evaluate(() => window.__rd.resume());
  await page.waitForTimeout(3500);
  return page.evaluate(() => ({ fps: window.__rd.state().fps, p95: window.__rd.state().frameMsP95 }));
}

test('the fps cap is reached, not just respected', async ({ page }) => {
  const free = await measure(page, '&fps=0');
  // The page must reach the display rate uncapped, or the cap cannot be judged. Tests run one at a time (playwright.config.ts) so it does.
  expect(free.fps, 'uncapped frame rate').toBeGreaterThanOrEqual(55);
  const capped = await measure(page, '&fps=30');
  expect(capped.fps).toBeGreaterThanOrEqual(27);
  expect(capped.fps).toBeLessThanOrEqual(33);
  expect(capped.p95).toBeLessThanOrEqual(40);
  const sixty = await measure(page, '&fps=60');
  expect(sixty.fps).toBeGreaterThanOrEqual(55);
});
