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

/** Counts pixels matching the cyan occluded car silhouette (0x00e5ff blended over occluder). */
async function countSilhouettePixels(page: Page): Promise<number> {
  return page.evaluate(() => {
    const src = document.querySelector('canvas')!;
    const c = document.createElement('canvas');
    c.width = src.clientWidth;
    c.height = src.clientHeight;
    const g = c.getContext('2d')!;
    g.drawImage(src, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let count = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gr = d[i + 1], b = d[i + 2];
      // Blended 0x00e5ff over grey road / terrain yields high G & B with low R
      if (gr >= 145 && b >= 165 && gr - r >= 70 && b - r >= 85) count++;
    }
    return count;
  });
}

test('car silhouette appears when occluded on a tunnel/covered section and stays hidden on open road (P2-12)', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => (window as unknown as { __rd?: CityRd }).__rd?.scene() === 'city', undefined, { timeout: 30_000 });
  await page.waitForTimeout(300);

  // On open road next to Space Needle, the GreaterDepth silhouette must not paint over the unoccluded car
  const openPixels = await countSilhouettePixels(page);
  expect(openPixels).toBeLessThan(10);

  // Teleport onto SR 99 tunnel (layer -4, lowH ~0.4 m) directly beneath the upper surface road (~5.1 m)
  await page.evaluate(() => {
    (window as unknown as { __rd: { teleport(p: { lat: number; lon: number }): void } }).__rd.teleport({ lat: 47.594116, lon: -122.335405 });
  });
  await page.waitForTimeout(400);

  const occludedPixels = await countSilhouettePixels(page);
  expect(occludedPixels, `expected cyan silhouette pixels under tunnel roof, got ${occludedPixels}`).toBeGreaterThan(30);
});

test('#loading progress bar shows a percentage during load and hides when scenery is ready (P2-13)', async ({ page }) => {
  test.setTimeout(60_000);
  // Delay manifest.json slightly so the loading overlay stays observable even when data/cache is absent
  await page.route('**/scenery/manifest.json', async (route) => {
    await new Promise((r) => setTimeout(r, 350));
    await route.continue();
  });
  await page.addInitScript(() => {
    const win = window as unknown as { __sawLoading?: string };
    const look = () => {
      const el = document.getElementById('loading');
      if (el && el.offsetParent !== null && /%/.test(el.textContent ?? '')) win.__sawLoading = el.textContent ?? '';
    };
    new MutationObserver(look).observe(document, { childList: true, subtree: true, characterData: true, attributes: true });
  });

  await page.goto('/?scene=city');
  await page.waitForFunction(() => (window as unknown as { __rd?: CityRd }).__rd?.scene() === 'city', undefined, { timeout: 30_000 });
  await page.waitForFunction(() => (window as unknown as { __rd: CityRd }).__rd.sceneryStats().ready, undefined, { timeout: 120_000 });

  const saw = await page.evaluate(() => (window as unknown as { __sawLoading?: string }).__sawLoading ?? '');
  expect(saw, 'expected visible #loading with percentage during load').toMatch(/\d+\s*%/);
  await expect(page.locator('#loading')).toBeHidden();
});



test('no landmark name in the picture or as a banner; the street signs stay (user, 2026-12-15)', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?scene=city&tiles=off');
  await page.waitForFunction(() => (window as unknown as { __rd?: CityRd }).__rd?.scene() === 'city', undefined, { timeout: 30_000 });
  type Rd = { teleport(p: string): void; signs(): { street: string[]; landmarks: string[] } };
  const signs = await page.evaluate(() => { const rd = (window as unknown as { __rd: Rd }).__rd; rd.teleport('pikePlace'); return rd.signs(); });
  expect(signs.landmarks).toContain('Pike Place Market'); // the car is where the name used to show
  expect(signs.street.length).toBeGreaterThan(0);
  await page.waitForTimeout(1000);
  await expect(page.locator('#landmark-banner')).toHaveCount(0);
  await expect(page.getByText('Pike Place Market').filter({ visible: true })).toHaveCount(0); // (the closed teleport menu has it)
  // the blue label (border 0x4fc3f7) hung over the market: none of its colour is in the picture
  const blue = await page.evaluate(() => {
    const c = document.querySelector('canvas')!;
    const o = document.createElement('canvas');
    o.width = c.width;
    o.height = c.height;
    const g = o.getContext('2d')!;
    g.drawImage(c, 0, 0);
    const d = g.getImageData(0, 0, o.width, o.height).data;
    let n = 0;
    for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k] - 0x4f) < 12 && Math.abs(d[k + 1] - 0xc3) < 12 && Math.abs(d[k + 2] - 0xf7) < 12) n++;
    return n;
  });
  expect(blue).toBe(0);
});
