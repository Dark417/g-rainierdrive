import { expect, test } from '@playwright/test';

test.setTimeout(120_000);

test('place-name search in #bigmap filters results and teleports via Enter or click', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => Boolean((window as unknown as { __rd?: { scene?: () => string } }).__rd?.scene?.()), { timeout: 90_000 });

  await page.keyboard.press('KeyM');
  const input = page.locator('[data-map-search]');
  await expect(input).toBeVisible();
  await input.fill('Yakima');
  await expect(page.locator('[data-map-result="yakima"]')).toBeVisible();
  await input.press('Enter');

  await page.waitForTimeout(250);
  const res = await page.evaluate(() => {
    const rd = (window as unknown as { __rd: { state: () => { pose: { position: { x: number; y: number; z: number } } }; map: () => { open: boolean } } }).__rd;
    return { pos: rd.state().pose.position, open: rd.map().open };
  });
  expect(res.open).toBe(false);
  expect(Math.hypot(res.pos.x, res.pos.z)).toBeGreaterThan(100_000);
  expect(errors).toEqual([]);
});

// PR #12 review (P3): a search teleport refreshes the scene at once, also while paused.
test('search teleport updates the road name without a physics tick', async ({ page }) => {
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  const r = await page.evaluate(() => {
    const rd = window.__rd;
    rd.pause();
    const before = rd.state().roadName;
    const ok = rd.teleportToPlace!('Yakima');
    const s = rd.state();
    return { before, after: s.roadName, ok, d: Math.hypot(s.pose.position.x, s.pose.position.z) };
  });
  expect(r.ok).toBe(true);
  expect(r.d).toBeGreaterThan(100_000);
  expect(r.after).not.toBe(r.before);
});
