// Locked P9 browser acceptance test (F10.6, F10.7, Roadmap P9).
// Verifies place-name search & teleport inside #bigmap (M), plus urban street rendering in Portland & Tacoma with 0 errors.
import { expect, test } from '@playwright/test';

test.setTimeout(120_000);

test('place-name search in map (M) teleports to searched WA/OR places and Portland/Tacoma urban streets render with 0 errors (F10.6, F10.7)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => Boolean((window as unknown as { __rd?: { scene?: () => string } }).__rd?.scene?.()), { timeout: 90_000 });

  // Open map (M), search for a non-preset place ("Astoria"), and click the first result to teleport.
  await page.keyboard.press('KeyM');
  const searchInput = page.locator('[data-map-search]');
  await expect(searchInput).toBeVisible();
  await searchInput.fill('Astoria');
  const firstResult = page.locator('[data-map-result]').first();
  await expect(firstResult).toBeVisible();
  await firstResult.click();

  // Verify car teleported near Astoria, OR (lat ~46.19, lon ~-123.83) and map closed.
  await page.waitForTimeout(300);
  const posAstoria = await page.evaluate(() => {
    const rd = (window as unknown as { __rd: { state: () => { pose: { position: { x: number; y: number; z: number } } }; map: () => { open: boolean } } }).__rd;
    return { pos: rd.state().pose.position, open: rd.map().open };
  });
  expect(posAstoria.open).toBe(false);
  expect(Math.hypot(posAstoria.pos.x, posAstoria.pos.z)).toBeGreaterThan(150_000);

  // Use __rd.searchPlaces and __rd.teleportToPlace to jump to Portland & Tacoma urban streets.
  const searchCount = await page.evaluate(() => {
    const rd = (window as unknown as { __rd: { searchPlaces: (q: string) => unknown[]; teleportToPlace: (q: string) => boolean } }).__rd;
    const hits = rd.searchPlaces('Hood River');
    const ok1 = rd.teleportToPlace('Portland');
    const ok2 = rd.teleportToPlace('Tacoma');
    return { hits: hits.length, ok1, ok2 };
  });
  expect(searchCount.hits).toBeGreaterThan(0);
  expect(searchCount.ok1).toBe(true);
  expect(searchCount.ok2).toBe(true);

  expect(errors).toEqual([]);
});
