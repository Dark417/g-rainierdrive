import { chromium } from '@playwright/test';
const OUT = 'D:/1X/g-rainierdrive/reports/playtest/261210-1919/shots/';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5183/?scene=corridor&tiles=off');
await page.waitForFunction(() => window.__rd?.scene?.() === 'corridor', undefined, { timeout: 90000 });
await page.evaluate(() => window.__rd.autopilot('loop'));
for (let i = 1; i <= 12; i++) { await page.waitForTimeout(2000); const s = await page.evaluate(() => window.__rd.state()); await page.screenshot({ path: OUT + `a2-${String(i*2).padStart(2,'0')}s.png` }); console.log(i*2, s.pose.position.x.toFixed(1), s.pose.position.z.toFixed(1), s.speed.toFixed(1), s.roadName); }
await browser.close();
