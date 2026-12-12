// Tasks P2-8: browser e2e tests for the `city` scene (with ?tiles=off and with cached open-data terrain).
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const HAS_CACHE = existsSync(resolve(__dirname, '../../data/cache/manifest.json'));

type Stats = { ready: boolean; tiles: number; buildings: number; landmarks: number };
type CityRd = {
  scene(): string;
  state(): { inConstraint: boolean; pose: { position: { x: number; y: number; z: number } } };
  sceneryStats(): Stats;
};

/** Counts distinct quantised RGB colours (4-bit per channel) sampled across the canvas. */
async function distinctColors(page: Page): Promise<number> {
  return page.evaluate(() => {
    const src = document.querySelector('canvas')!;
    const c = document.createElement('canvas');
    c.width = 160; c.height = 90;
    const g = c.getContext('2d')!;
    g.drawImage(src, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const set = new Set<number>();
    for (let i = 0; i < d.length; i += 4) set.add(((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4));
    return set.size;
  });
}

test('?scene=city&tiles=off loads in under 10 s with no errors and talks only to localhost', async ({ page }) => {
  const errors: string[] = [];
  const foreign: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) foreign.push(r.url()); });

  const t0 = Date.now();
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => (window as unknown as { __rd?: CityRd }).__rd?.scene() === 'city', undefined, { timeout: 15_000 });
  const loadMs = Date.now() - t0;
  expect(loadMs).toBeLessThan(10_000);

  const stats = await page.evaluate(() => (window as unknown as { __rd: CityRd }).__rd.sceneryStats());
  expect(stats).toEqual({ ready: true, tiles: 0, buildings: 0, landmarks: 0 });
  const s = await page.evaluate(() => (window as unknown as { __rd: CityRd }).__rd.state());
  expect(s.inConstraint).toBe(true);
  expect(s.pose.position.y).toBeGreaterThan(25);
  expect(errors).toEqual([]);
  expect(foreign).toEqual([]);
});

test('?scene=city with cached scenery renders markedly more colours than ?tiles=off', async ({ page }) => {
  if (!HAS_CACHE) return;
  test.setTimeout(180_000);
  const errors: string[] = [];
  const foreign: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) foreign.push(r.url()); });

  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => (window as unknown as { __rd?: CityRd }).__rd?.scene() === 'city', undefined, { timeout: 30_000 });
  await page.waitForTimeout(300);
  const offColors = await distinctColors(page);

  await page.goto('/?scene=city');
  await page.waitForFunction(() => (window as unknown as { __rd?: CityRd }).__rd?.scene() === 'city', undefined, { timeout: 30_000 });
  await page.waitForFunction(() => (window as unknown as { __rd: CityRd }).__rd.sceneryStats().ready, undefined, { timeout: 120_000 });
  await page.waitForTimeout(400);
  const stats = await page.evaluate(() => (window as unknown as { __rd: CityRd }).__rd.sceneryStats());
  expect(stats.tiles).toBeGreaterThan(10);
  const onColors = await distinctColors(page);
  expect(onColors, `cached colours ${onColors} vs tiles=off ${offColors}`).toBeGreaterThan(offColors + 15);
  expect(errors).toEqual([]);
  expect(foreign).toEqual([]);
});
