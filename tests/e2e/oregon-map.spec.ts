// P8-2: Two-state WA+OR #bigmap city teleport e2e test.
import { expect, test } from '@playwright/test';

test('two-state bigmap teleports to Cannon Beach, Mt. Hood, and Eugene with 0 errors', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });

  for (const city of ['cannonBeach', 'mtHood', 'eugene']) {
    await page.keyboard.press('KeyM');
    const btn = page.locator(`#bigmap [data-map-city="${city}"]`);
    await expect(btn, `city button ${city}`).toBeVisible();
    await btn.click();
    await expect(page.locator('#bigmap')).toBeHidden();
    const st = await page.evaluate(() => window.__rd.state());
    expect(st.inConstraint, `${city} inConstraint`).toBe(true);
    if (city === 'mtHood') expect(st.pose.position.y).toBeGreaterThan(1_100);
  }
  expect(errors).toEqual([]);
});
