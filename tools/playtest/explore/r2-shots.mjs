import { chromium } from '@playwright/test';
const OUT = 'D:/1X/g-rainierdrive/reports/playtest/261210-1919/shots/';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', (e) => errs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
const reqs = new Set(); page.on('request', (r) => { const u = new URL(r.url()); if (u.hostname !== 'localhost') reqs.add(u.hostname); });
await page.goto('http://localhost:5183/?scene=corridor&tiles=off');
await page.waitForFunction(() => window.__rd?.scene?.() === 'corridor', undefined, { timeout: 90000 });
const info = async (n) => { const s = await page.evaluate(() => window.__rd.state()); console.log(n, 'pos', s.pose.position.x.toFixed(0), s.pose.position.y.toFixed(2), s.pose.position.z.toFixed(0), 'speed', s.speed.toFixed(1), 'road', s.roadName, 'hud:', JSON.stringify(await page.locator('#hud').textContent())); };
const shot = async (n) => { await page.screenshot({ path: OUT + n + '.png' }); };
await page.waitForTimeout(1500); await shot('r2-01-spawn'); await info('spawn');
// before first key: teleports
await page.evaluate(() => window.__rd.teleport('i5')); await page.waitForTimeout(300); await shot('r2-02-i5-nokey'); await info('i5 no key');
await page.evaluate(() => window.__rd.teleport('seatac')); await page.waitForTimeout(300); await shot('r2-03-seatac-nokey'); await info('seatac no key');
// first key, then driving
await page.keyboard.down('w'); await page.waitForTimeout(1500); await page.keyboard.up('w'); await info('after W 1.5 s');
for (const place of ['i5', 'seatac', 'spaceNeedle']) {
  await page.evaluate((p) => window.__rd.teleport(p), place); await page.waitForTimeout(100); await shot(`r2-04-${place}-100ms`); await info(`${place} +100ms`);
  await page.waitForTimeout(900); await shot(`r2-05-${place}-1s`); await info(`${place} +1s`);
}
await page.keyboard.down('w'); await page.waitForTimeout(100); await shot('r2-06-needle-W-100ms'); await info('needle W +100ms'); await page.waitForTimeout(2500); await shot('r2-06b-needle-W-2.6s'); await info('needle W +2.6s'); await page.keyboard.up('w');
// teleport while moving fast + immediate throttle
await page.keyboard.down('w'); await page.evaluate(() => window.__rd.teleport('i5')); await page.waitForTimeout(100); await shot('r2-07-i5-held-W-100ms'); await info('i5 W held +100ms'); await page.waitForTimeout(1500); await shot('r2-07b-i5-held-W-1.6s'); await info('i5 W +1.6s'); await page.keyboard.up('w');
// reset key
await page.keyboard.press('r'); await page.waitForTimeout(150); await shot('r2-08-reset-150ms'); await info('R +150ms');
// autopilot
await page.evaluate(() => window.__rd.teleport('spaceNeedle')); await page.evaluate(() => window.__rd.autopilot('loop'));
for (const sec of [2, 5, 10, 15, 20]) { await page.waitForTimeout(sec === 2 ? 2000 : sec === 5 ? 3000 : 5000); await shot(`r2-09-ap-${String(sec).padStart(2, '0')}s`); await info(`autopilot ${sec}s`); }
// autopilot from far/against: teleport to seatac (off loop?) then autopilot
await page.evaluate(() => window.__rd.autopilot(null)); await page.evaluate(() => window.__rd.teleport('i5')); await page.evaluate(() => window.__rd.autopilot('loop')); await page.waitForTimeout(3000); await shot('r2-10-ap-from-i5-3s'); await info('ap from i5 3s');
console.log('errors', JSON.stringify(errs.slice(0, 5)), 'external hosts', [...reqs].join(','));
await browser.close();
