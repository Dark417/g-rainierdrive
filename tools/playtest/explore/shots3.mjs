import { chromium } from '@playwright/test';
const OUT = 'D:/1X/g-rainierdrive/reports/playtest/261210-1919/shots/';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5183/?scene=corridor&tiles=off');
await page.waitForFunction(() => window.__rd?.scene?.() === 'corridor', undefined, { timeout: 90000 });
const info = async (n) => { const s = await page.evaluate(() => window.__rd.state()); console.log(n, s.pose.position.x.toFixed(0), s.pose.position.z.toFixed(0), s.roadName, 'hud:', (await page.locator('#hud').textContent())); };
await page.keyboard.press('Shift'); await page.waitForTimeout(500);
for (const place of ['i5', 'seatac']) {
  await page.evaluate((p) => window.__rd.teleport(p), place);
  for (const w of [100, 700, 2500]) { await page.waitForTimeout(w === 100 ? 100 : w - (w === 700 ? 100 : 700)); await page.screenshot({ path: OUT + `t-${place}-${w}ms.png` }); await info(`${place} +${w}ms`); }
}
await page.evaluate(() => window.__rd.teleport('spaceNeedle')); await page.waitForTimeout(3000); await info('needle');
await page.evaluate(() => window.__rd.autopilot('loop'));
for (let i = 1; i <= 5; i++) { await page.waitForTimeout(4000); await page.screenshot({ path: OUT + `t-ap-${i*4}s.png` }); await info(`ap ${i*4}s`); }
await browser.close();
