// P2 acceptance in a real page: the city scene with open-data scenery (Roadmap P2; Requirements F1.3, F4.1-F4.4).
// Needs data/cache (run `npm run fetch:scenery` on the PC first). Locked for implementers.
import { expect, test, type Page } from '@playwright/test';

const URL = '/?scene=city';

type State = { speed: number; inConstraint: boolean; roadName: string; pose: { position: { x: number; y: number; z: number } } };
type Stats = { ready: boolean; tiles: number; buildings: number; landmarks: number };
type Rd = {
  state(): State; scene(): string; pause(): void; resume(): void; step(n: number): void;
  teleport(p: string | { lat: number; lon: number }): void;
  /** Counts of what the scenery is drawing now; `ready` = everything near the car is loaded. */
  sceneryStats(): Stats;
  /** Screen position (CSS pixels) of a point given by lat, lon and altitude in metres; `visible` = in front of the camera and inside the picture. */
  project(p: { lat: number; lon: number; alt: number }): { x: number; y: number; visible: boolean };
};
declare global { interface Window { __rd: Rd; __sawLoading?: string } }

async function open(page: Page): Promise<{ errors: string[]; foreign: string[] }> {
  const errors: string[] = [];
  const foreign: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) foreign.push(r.url()); });
  await page.addInitScript(() => {
    const look = () => {
      const el = document.getElementById('loading');
      if (el && el.offsetParent !== null && /%/.test(el.textContent ?? '')) window.__sawLoading = el.textContent ?? '';
    };
    new MutationObserver(look).observe(document, { childList: true, subtree: true, characterData: true, attributes: true });
  });
  await page.goto(URL);
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 120_000 });
  return { errors, foreign };
}

async function settled(page: Page): Promise<Stats> {
  await page.waitForFunction(() => window.__rd.sceneryStats().ready, undefined, { timeout: 180_000 });
  await page.waitForTimeout(500);
  return page.evaluate(() => window.__rd.sceneryStats());
}

/** RGB of the canvas pixel at CSS position (x, y). */
async function pixel(page: Page, x: number, y: number): Promise<[number, number, number]> {
  return page.evaluate(([px, py]) => {
    const src = document.querySelector('canvas')!;
    const c = document.createElement('canvas');
    c.width = src.clientWidth; c.height = src.clientHeight;
    const g = c.getContext('2d')!;
    g.drawImage(src, 0, 0, c.width, c.height);
    const d = g.getImageData(Math.round(px), Math.round(py), 1, 1).data;
    return [d[0], d[1], d[2]] as [number, number, number];
  }, [x, y]);
}

test('the city loads behind a progress bar, shows terrain, and talks to nobody but localhost (F1.3, F4.1)', async ({ page }) => {
  test.setTimeout(360_000);
  const { errors, foreign } = await open(page);
  const stats = await settled(page);
  expect(await page.evaluate(() => window.__sawLoading ?? ''), 'a visible #loading with a percentage during the load').toMatch(/\d+\s*%/);
  await expect(page.locator('#loading')).toBeHidden();
  expect(stats.tiles).toBeGreaterThan(10);
  const s = await page.evaluate(() => window.__rd.state());
  expect(s.inConstraint).toBe(true);
  expect(Math.hypot(s.pose.position.x, s.pose.position.z)).toBeLessThan(400);
  expect(s.pose.position.y).toBeGreaterThan(25);
  expect(s.pose.position.y).toBeLessThan(62);
  expect((await page.locator('canvas').screenshot()).length).toBeGreaterThan(40_000);
  expect(errors).toEqual([]);
  expect(foreign).toEqual([]);
});

test('Downtown has its buildings, and the landmarks exist (F4.1, F4.2)', async ({ page }) => {
  test.setTimeout(360_000);
  await open(page);
  await settled(page);
  await page.evaluate(() => window.__rd.teleport({ lat: 47.6085, lon: -122.335 }));
  const stats = await settled(page);
  expect(stats.buildings).toBeGreaterThan(300);
  expect(stats.landmarks).toBeGreaterThanOrEqual(3);
  const s = await page.evaluate(() => window.__rd.state());
  expect(s.inConstraint).toBe(true);
});

test('from I-5 southbound, Rainier stands on the horizon (F4.3)', async ({ page }) => {
  test.setTimeout(360_000);
  await open(page);
  await settled(page);
  await page.evaluate(() => window.__rd.teleport('i5'));
  await settled(page);
  await page.waitForTimeout(3000); // the camera settles behind the car
  const p = await page.evaluate(() => window.__rd.project({ lat: 46.8523, lon: -121.7603, alt: 4392 }));
  expect(p.visible, `Rainier's summit projects to (${p.x.toFixed(0)}, ${p.y.toFixed(0)})`).toBe(true);
  const size = page.viewportSize()!;
  expect(p.y).toBeLessThan(size.height * 0.6);
  const mountain = await pixel(page, p.x, p.y + 10);
  const sky = await pixel(page, p.x, Math.max(2, p.y - 40));
  const diff = Math.max(...mountain.map((v, i) => Math.abs(v - sky[i])));
  expect(diff, `mountain ${mountain} against sky ${sky}`).toBeGreaterThan(12);
});
