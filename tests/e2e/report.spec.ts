import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const debugDir = resolve(__dirname, '../../debug');

test('report() writes screenshot, state, replay and note into debug/', async ({ page, request }) => {
  await page.goto('/?scene=physics&tiles=off');
  await page.waitForFunction(() => (window as any).__rd?.scene() === 'physics', undefined, { timeout: 60_000 });
  await page.evaluate(() => (window as any).__rd.input({ throttle: 1 }));
  await page.waitForTimeout(400);
  const dir: string = await page.evaluate(() => (window as any).__rd.report('e2e'));
  try {
    expect(statSync(join(dir, 'screenshot.png')).size).toBeGreaterThan(1000);
    expect(typeof JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8')).speed).toBe('number');
    const replay = JSON.parse(readFileSync(join(dir, 'replay.json'), 'utf8'));
    expect(replay.inputs.length).toBeGreaterThan(0);
    expect(typeof replay.speed).toBe('number'); // the replay starts at the recorded speed (P1-12)
    expect(readFileSync(join(dir, 'note.txt'), 'utf8')).toContain('e2e');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // refused: foreign origin, missing marker header, wrong shape
  const before = existsSync(debugDir) ? readdirSync(debugDir).length : 0;
  const url = '/__rd/report';
  expect((await request.post(url, { data: {}, headers: { 'x-rd-report': '1', origin: 'http://evil.example' } })).status()).toBe(403);
  expect((await request.post(url, { data: {} })).status()).toBe(403);
  expect((await request.post(url, { data: { note: 'x' }, headers: { 'x-rd-report': '1' } })).status()).toBe(400);
  expect(existsSync(debugDir) ? readdirSync(debugDir).length : 0).toBe(before);
});
