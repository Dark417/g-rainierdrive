import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, query = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`/?scene=physics&tiles=off${query}`);
  await page.waitForSelector('canvas[data-frames]', { timeout: 60_000 });
  return errors;
}

const read = (page: Page) =>
  page.evaluate(() => {
    const d = document.querySelector('canvas')!.dataset;
    return { frames: Number(d.frames), speed: Number(d.speed), z: Number(d.z) };
  });

test('loads without errors and the picture is not one flat colour', async ({ page }) => {
  const errors = await open(page);
  await page.waitForTimeout(1000);
  const shot = await page.locator('canvas').screenshot();
  expect(shot.length).toBeGreaterThan(5000);
  expect(errors).toEqual([]);
});

test('holding W drives the car north', async ({ page }) => {
  await open(page);
  const z0 = (await read(page)).z;
  await page.locator('canvas').click();
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await read(page)).speed, { timeout: 30_000 }).toBeGreaterThan(2);
  expect((await read(page)).z).toBeLessThan(z0 - 1);
  await page.keyboard.up('KeyW');
});

test('rendering is capped at 30 fps by default and ?fps= changes it', async ({ page }) => {
  await open(page);
  const measure = async () => {
    const a = await read(page);
    await page.waitForTimeout(3000);
    const b = await read(page);
    return (b.frames - a.frames) / 3;
  };
  const fps = await measure();
  console.log(`measured default fps: ${fps.toFixed(1)}`);
  expect(fps).toBeGreaterThan(0);
  expect(fps).toBeLessThanOrEqual(36);

  await open(page, '&fps=10');
  const slow = await measure();
  console.log(`measured ?fps=10: ${slow.toFixed(1)}`);
  expect(slow).toBeLessThanOrEqual(12);
});
