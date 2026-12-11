import { chromium } from '@playwright/test';
const OUT = 'D:/1X/g-rainierdrive/reports/playtest/261210-1919/shots/';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const log = { errors: [], foreign: [] };
async function load(url, name) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => log.errors.push(`${name}: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.errors.push(`${name} [${m.type()}]: ${m.text()}`); });
  page.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) log.foreign.push(r.url()); });
  const t0 = Date.now();
  await page.goto(url);
  await page.waitForFunction(() => window.__rd?.scene?.() === 'corridor', undefined, { timeout: 90000 });
  console.log(name, 'loaded in', Date.now() - t0, 'ms');
  return page;
}
const snap = async (page, name) => { await page.waitForTimeout(700); await page.screenshot({ path: OUT + name + '.png' }); const s = await page.evaluate(() => window.__rd.state()); console.log(name, JSON.stringify({ speed: s.speed, road: s.roadName, in: s.inConstraint, up: s.upright, pos: s.pose.position })); };
const hudText = (page) => page.locator('#hud').textContent();
let page = await load('http://localhost:5183/?scene=corridor&tiles=off', 'corridor');
await snap(page, '01-spawn'); console.log('hud:', await hudText(page));
await page.evaluate(() => { window.__rd.teleport('i5'); }); await snap(page, '02-i5');
await page.evaluate(() => { window.__rd.teleport('seatac'); }); await snap(page, '03-seatac');
await page.evaluate(() => { window.__rd.teleport('spaceNeedle'); });
await page.evaluate(() => window.__rd.autopilot('loop'));
for (let i = 1; i <= 4; i++) { await page.waitForTimeout(5000); await snap(page, `04-autopilot-${i * 5}s`); }
console.log('hud after autopilot:', await hudText(page));
// Reset key
await page.keyboard.press('r'); await snap(page, '05-after-R');
// drive with keys into a wall
await page.keyboard.down('w'); await page.waitForTimeout(6000); await page.keyboard.up('w'); await snap(page, '06-held-W-6s');
await page.keyboard.down('s'); await page.waitForTimeout(3000); await snap(page, '07-reverse'); await page.keyboard.up('s');
await page.close();
page = await load('http://localhost:5183/', 'default');
await snap(page, '08-default-scene');
await page.close();
console.log(JSON.stringify(log));
await browser.close();
