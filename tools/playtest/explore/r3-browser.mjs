import { chromium } from '@playwright/test';
import fs from 'node:fs';
const OUT = 'D:/1X/g-rainierdrive/reports/playtest/261210-2039/shots/'; fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = []; page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); }); page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto('http://localhost:5183/?scene=corridor&tiles=off');
await page.waitForFunction(() => window.__rd?.scene?.() === 'corridor', undefined, { timeout: 90000 });
const st = () => page.evaluate(() => { const s = window.__rd.state(); return `${s.pose.position.x.toFixed(0)},${s.pose.position.z.toFixed(0)} sp ${s.speed.toFixed(1)} up ${s.upright.toFixed(2)} road ${s.roadName}`; });
console.log('spawn', await st()); await page.screenshot({ path: OUT + 'r3-kbd-0s.png' });
// keyboard drive 15 s: W held, steering with A then D
await page.keyboard.down('KeyW');
const t0 = Date.now(); let shot = 0; let phase = 0;
while (Date.now() - t0 < 15000) {
  const e = (Date.now() - t0) / 1000; const want = Math.floor(e / 2.5) % 3; // 0 straight,1 A,2 D
  if (want !== phase) { if (phase === 1) await page.keyboard.up('KeyA'); if (phase === 2) await page.keyboard.up('KeyD'); if (want === 1) await page.keyboard.down('KeyA'); if (want === 2) await page.keyboard.down('KeyD'); phase = want; }
  if (e > 5 * (shot + 1) - 2.5 && shot < 3) { shot++; await page.screenshot({ path: OUT + `r3-kbd-${shot}.png` }); console.log('t', e.toFixed(1), await st()); }
  await page.waitForTimeout(100);
}
await page.keyboard.up('KeyW'); if (phase === 1) await page.keyboard.up('KeyA'); if (phase === 2) await page.keyboard.up('KeyD');
console.log('after 15 s', await st());
// autopilot then keyboard takeover
await page.evaluate(() => window.__rd.autopilot('loop')); await page.waitForTimeout(5000); console.log('autopilot 5 s', await st()); await page.screenshot({ path: OUT + 'r3-autopilot-5s.png' });
const a = await page.evaluate(() => window.__rd.state().pose.position); await page.waitForTimeout(1500); const a2 = await page.evaluate(() => window.__rd.state().pose.position);
console.log('ap moving', Math.hypot(a2.x - a.x, a2.z - a.z).toFixed(1), 'm in 1.5 s');
await page.keyboard.down('KeyS'); await page.waitForTimeout(2500); await page.screenshot({ path: OUT + 'r3-takeover-S-2.5s.png' }); const b = await st(); console.log('after S held 2.5 s', b);
await page.keyboard.up('KeyS'); await page.waitForTimeout(2000); console.log('2 s after release (autopilot would resume moving)', await st());
// F9
const before = fs.readdirSync('D:/1X/g-rainierdrive/debug'); await page.keyboard.press('F9'); await page.waitForTimeout(4000);
const after = fs.readdirSync('D:/1X/g-rainierdrive/debug'); const nf = after.filter(x => !before.includes(x)); console.log('F9 new folders', JSON.stringify(nf));
if (nf[0]) console.log('contents', JSON.stringify(fs.readdirSync('D:/1X/g-rainierdrive/debug/' + nf[0])));
console.log('console errors/warnings', errors.length, JSON.stringify(errors.slice(0, 5)));
await browser.close();
