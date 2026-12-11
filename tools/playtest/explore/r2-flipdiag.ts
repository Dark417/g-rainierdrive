import fs from 'node:fs';
import { open, roadWorld, ctl } from './common';
const { corridor } = roadWorld(); const w = corridor.walls;
const wallDist = (p: any) => { let d = 1e9; for (let k = 0; k < w.length; k += 4) { const ax = w[k], az = w[k+1], bx = w[k+2], bz = w[k+3]; if (Math.abs(ax - p.x) > 40 && Math.abs(bx - p.x) > 40) continue; const l2 = (bx-ax)**2 + (bz-az)**2 || 1; const t = Math.max(0, Math.min(1, ((p.x-ax)*(bx-ax)+(p.z-az)*(bz-az))/l2)); d = Math.min(d, Math.hypot(p.x-ax-t*(bx-ax), p.z-az-t*(bz-az))); } return d; };
(async () => {
  const bad = JSON.parse(fs.readFileSync('reports/playtest/261210-1919/replays/r2-moves-bad.json', 'utf8')); const o = await open(); const car = o.scene.active; const rows: any[] = [];
  for (const b of bad) {
    car.spawn(b.pose, b.sp); let minWall = 1e9, minWallBefore = 1e9, maxSpeedDrop = 0, prev = b.sp, flipAt = -1, wallAtFlip = 0, spAtFlip = 0, maxLatBeforeWall = 0, first = -1;
    for (let i = 0; i < 700; i++) { o.scene.step(ctl(1, 0, -1)); const s = car.state(); const d = wallDist(s.pose.position); if (d < 1.6 && first < 0) first = i; minWall = Math.min(minWall, d); maxSpeedDrop = Math.max(maxSpeedDrop, prev - s.speed); prev = s.speed; if (s.upright < 0.3) { flipAt = i; wallAtFlip = d; spAtFlip = s.speed; break; } }
    rows.push({ label: b.label, flipAt, firstWallContactTick: first, minWallDistCentre: +minWall.toFixed(2), wallAtFlip: +wallAtFlip.toFixed(2), speedAtFlip: +spAtFlip.toFixed(1), maxSpeedDropPerTick: +maxSpeedDrop.toFixed(2) });
  }
  console.table(rows); o.close();
})();
