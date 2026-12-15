// P10-F3-T2: the headlights light the road at night and are off at noon, rain falls, the car drives the same in any weather.
import { expect, test, type Page } from '@playwright/test';

/** Mean brightness (0..255) of the canvas in a box given in fractions of its size. */
const brightness = (page: Page, box: [number, number, number, number]) =>
  page.evaluate(([x0, y0, x1, y1]) => {
    const c = document.querySelector('canvas')!;
    const o = document.createElement('canvas');
    o.width = c.width;
    o.height = c.height;
    const g = o.getContext('2d')!;
    g.drawImage(c, 0, 0);
    const d = g.getImageData(Math.round(x0 * c.width), Math.round(y0 * c.height), Math.round((x1 - x0) * c.width), Math.round((y1 - y0) * c.height)).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    return sum / (d.length / 4);
  }, box);

const AHEAD: [number, number, number, number] = [0.46, 0.55, 0.54, 0.7]; // the road in front of the car
const BESIDE: [number, number, number, number] = [0.8, 0.55, 0.88, 0.7]; // the ground far to the right of it

async function open(page: Page, query: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`/?scene=physics&tiles=off&${query}`);
  await page.waitForFunction(() => window.__rd?.scene() === 'physics', undefined, { timeout: 60_000 });
  await page.evaluate(() => window.__rd.pause());
  await page.waitForTimeout(1500); // the camera comes to rest, the light is set
  return errors;
}

test('night: the road ahead is lit; noon: lamps off, the same light everywhere', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page, 'time=22:00');
  expect(await page.evaluate(() => window.__rd.environment())).toMatchObject({ time: '22:00', weather: 'clear', lamps: true });
  const [lit, dark] = [await brightness(page, AHEAD), await brightness(page, BESIDE)];
  expect(lit).toBeGreaterThan(60);
  expect(lit).toBeGreaterThan(dark * 1.8);

  errors.push(...(await open(page, 'time=noon')));
  expect(await page.evaluate(() => window.__rd.environment())).toMatchObject({ time: '12:00', lamps: false });
  const [ahead, beside] = [await brightness(page, AHEAD), await brightness(page, BESIDE)];
  expect(Math.abs(ahead - beside)).toBeLessThan(15);
  expect(errors).toEqual([]);
});

test('rain moves in a paused picture, clear weather does not; both drive the same', async ({ page }) => {
  test.setTimeout(120_000);
  const run = async (weather: string) => {
    const errors = await open(page, `time=noon&weather=${weather}`);
    const a = await page.locator('canvas').first().screenshot();
    await page.waitForTimeout(400);
    const b = await page.locator('canvas').first().screenshot();
    const pose = await page.evaluate(() => {
      window.__rd.input({ throttle: 1, steer: 0.3 });
      window.__rd.step(300);
      return JSON.stringify(window.__rd.state().pose);
    });
    expect(errors).toEqual([]);
    return { moving: !a.equals(b), pose };
  };
  const clear = await run('clear');
  const rain = await run('rain');
  expect([clear.moving, rain.moving]).toEqual([false, true]);
  expect(rain.pose).toBe(clear.pose);
});

test('city: the sky is bright at noon and dark at 23:00, with 0 errors', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const sky: [number, number, number, number] = [0.02, 0.15, 0.2, 0.25];
  const values: number[] = [];
  for (const time of ['noon', '23:00']) {
    await page.goto(`/?scene=city&tiles=off&time=${time}`);
    await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
    await page.waitForTimeout(1500);
    values.push(await brightness(page, sky));
  }
  expect(values[0]).toBeGreaterThan(150);
  expect(values[1]).toBeLessThan(50);
  expect(errors).toEqual([]);
});

test('city at 22:00: the street lamps are there before the first step and without any input (review P10 round 1 finding 6)', async ({ page }) => {
  test.setTimeout(180_000);
  // stop the game the moment its debug API appears, so no physics step runs
  await page.addInitScript(() => {
    let rd: typeof window.__rd;
    Object.defineProperty(window, '__rd', { get: () => rd, set: (v) => { rd = v; rd.pause(); } });
  });
  await page.goto('/?scene=city&tiles=off&time=22:00');
  await page.waitForFunction(() => window.__rd?.scene() === 'city', undefined, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  /** Pixels in the colour of a lamp head (0xffdfa8), which nothing else has. */
  const heads = await page.evaluate(() => {
    const c = document.querySelector('canvas')!;
    const o = document.createElement('canvas');
    o.width = c.width;
    o.height = c.height;
    const g = o.getContext('2d')!;
    g.drawImage(c, 0, 0);
    const d = g.getImageData(0, 0, o.width, o.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 225 && Math.abs(d[i] - d[i + 1] - 32) < 14 && Math.abs(d[i + 1] - d[i + 2] - 55) < 20) n++;
    return n;
  });
  console.log(`lamp head pixels: ${heads}`);
  expect(heads).toBeGreaterThan(20);
});
