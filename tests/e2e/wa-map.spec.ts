// P7-4/P7-5: Statewide bigmap city teleport & ferry crossing e2e test.
import { expect, test } from '@playwright/test';

test('statewide bigmap lists WA cities and teleports to Bellingham, Olympic NP, and Mt. Baker with 0 errors', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });

  for (const city of ['bellingham', 'olympic', 'mtBaker']) {
    await page.keyboard.press('KeyM');
    const btn = page.locator(`#bigmap [data-map-city="${city}"]`);
    await expect(btn, `city button ${city}`).toBeVisible();
    await btn.click();
    await expect(page.locator('#bigmap')).toBeHidden();
    const st = await page.evaluate(() => window.__rd.state());
    expect(st.inConstraint, `${city} inConstraint`).toBe(true);
  }
  expect(errors).toEqual([]);
});

// PR #12 review (P3): near a dock the HUD shows the ferry key; away from it the hint is gone.
test('the F ferry hint shows at a dock and hides away from it', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  const hint = page.locator('#ferry-hint');
  await expect(hint).toBeHidden();
  await page.evaluate(() => window.__rd.ferry!('bainbridge-seattle')); // lands at Colman Dock, Seattle
  await expect(hint).toBeVisible();
  await expect(hint).toContainText('F: Ferry Seattle Colman Dock → Bainbridge Island');
  await page.keyboard.press('KeyT');
  await page.locator('#teleport-menu [data-teleport="spaceNeedle"]').click();
  await expect(hint).toBeHidden();
});
