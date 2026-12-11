import { chromium } from '@playwright/test';
const OUT = 'D:/1X/g-rainierdrive/reports/playtest/261210-1801/shots/';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5183/?scene=corridor&tiles=off');
await page.waitForFunction(() => window.__rd?.scene?.() === 'corridor', undefined, { timeout: 90000 });
const snap = async (n) => { await page.waitForTimeout(700); await page.screenshot({ path: OUT + n + '.png' }); const s = await page.evaluate(() => window.__rd.state()); console.log(n, s.pose.position.x.toFixed(0), s.pose.position.z.toFixed(0), s.speed.toFixed(1)); };
await page.evaluate(() => window.__rd.teleport('i5')); await snap('r4-i5');
await page.evaluate(() => window.__rd.teleport('seatac')); await snap('r4-seatac');
await page.evaluate(() => window.__rd.teleport('spaceNeedle')); await page.evaluate(() => window.__rd.autopilot('loop'));
for (let i = 1; i <= 14; i++) { await page.waitForTimeout(1500); await page.screenshot({ path: OUT + `r4-ap-${String(i).padStart(2,'0')}.png` }); const s = await page.evaluate(() => window.__rd.state()); console.log(i, (i*1.5).toFixed(1), s.pose.position.x.toFixed(0), s.pose.position.z.toFixed(0), s.speed.toFixed(1)); }
await browser.close();
