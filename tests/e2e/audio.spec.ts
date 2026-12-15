// P10-F4-T2: sound starts with the first key at a low volume, follows the car, and N mutes it.
import { expect, test } from '@playwright/test';

type Audio = { running: boolean; muted: boolean; volume: number; mix: { engineHz: number; cityGain: number } | null };
const audio = (page: import('@playwright/test').Page) => page.evaluate(() => window.__rd.audio() as unknown) as Promise<Audio>;

test('silent before the first key, low volume after it, N mutes and unmutes, nothing leaves localhost', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const outside: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' && /AudioContext/.test(m.text())) errors.push(m.text()); });
  page.on('request', (r) => { if (!/^(blob:|data:|https?:\/\/localhost[:/])/.test(r.url())) outside.push(r.url()); });
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  expect(await audio(page)).toMatchObject({ running: false, muted: false });

  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await audio(page)).running, { timeout: 15_000 }).toBe(true);
  const idle = 48; // Hz, the note of a standing car with no throttle
  await expect.poll(async () => (await audio(page)).mix?.engineHz ?? 0, { timeout: 15_000 }).toBeGreaterThan(idle + 14); // throttle alone gives 14
  await page.keyboard.up('KeyW');
  const on = await audio(page);
  expect(on.muted).toBe(false);
  expect(on.volume).toBeGreaterThan(0);
  expect(on.volume).toBeLessThanOrEqual(0.2);
  expect(on.mix!.cityGain).toBeGreaterThan(0); // the start is downtown

  await page.keyboard.press('KeyN');
  expect((await audio(page)).muted).toBe(true);
  await page.keyboard.press('KeyN');
  expect((await audio(page)).muted).toBe(false);

  // typing an n into the map's search box is not the mute key
  await page.keyboard.press('KeyM');
  await page.locator('[data-map-search]').click();
  await page.keyboard.type('north');
  expect((await audio(page)).muted).toBe(false);

  expect(errors).toEqual([]);
  expect(outside).toEqual([]);
});

test('N leaves the autopilot on', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?scene=corridor&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene() === 'corridor', undefined, { timeout: 60_000 });
  await page.evaluate(() => { window.__rd.autopilot('loop'); });
  await page.waitForTimeout(1500);
  await page.keyboard.press('KeyN');
  const v0 = await page.evaluate(() => window.__rd.state().speed);
  await expect.poll(() => page.evaluate(() => window.__rd.state().speed), { timeout: 20_000 }).toBeGreaterThan(v0 + 2);
});
