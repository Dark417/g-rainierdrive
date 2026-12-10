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
  // A machine that cannot reach 55 fps uncapped cannot show whether the cap is reached; the unit tests in loop.test.ts still cover the logic.
  if (free.fps < 55) {
    test.info().annotations.push({ type: 'not judged', description: `only ${free.fps.toFixed(1)} fps uncapped` });
    return;
  }
  const capped = await measure(page, '&fps=30');
  expect(capped.fps).toBeGreaterThanOrEqual(27);
  expect(capped.fps).toBeLessThanOrEqual(33);
  expect(capped.p95).toBeLessThanOrEqual(40);
  const sixty = await measure(page, '&fps=60');
  expect(sixty.fps).toBeGreaterThanOrEqual(55);
});
