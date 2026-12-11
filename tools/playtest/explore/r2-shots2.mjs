import { chromium } from '@playwright/test';
const OUT = 'D:/1X/g-rainierdrive/reports/playtest/261210-1919/shots/';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (let run = 1; run <= 3; run++) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto('http://localhost:5183/?scene=corridor&tiles=off');
  await page.waitForFunction(() => window.__rd?.scene?.() === 'corridor', undefined, { timeout: 90000 });
  await page.evaluate(() => window.__rd.autopilot('loop'));
  for (const sec of [8, 14, 20]) { await page.waitForTimeout(sec === 8 ? 8000 : 6000); await page.screenshot({ path: OUT + `r2-ap-run${run}-${sec}s.png` }); const s = await page.evaluate(() => window.__rd.state()); console.log('run', run, sec, 's', s.pose.position.x.toFixed(0), s.pose.position.z.toFixed(0), s.speed.toFixed(1), s.roadName); }
  await page.close();
}
await browser.close();
