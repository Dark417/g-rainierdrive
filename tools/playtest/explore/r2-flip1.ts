import fs from 'node:fs';
import { open, roadWorld, ctl } from './common';
const { corridor } = roadWorld(); const w = corridor.walls;
const wallDist = (p: any) => { let d = 1e9; for (let k = 0; k < w.length; k += 4) { const ax = w[k], az = w[k+1], bx = w[k+2], bz = w[k+3]; if (Math.abs(ax - p.x) > 40 && Math.abs(bx - p.x) > 40) continue; const l2 = (bx-ax)**2 + (bz-az)**2 || 1; const t = Math.max(0, Math.min(1, ((p.x-ax)*(bx-ax)+(p.z-az)*(bz-az))/l2)); d = Math.min(d, Math.hypot(p.x-ax-t*(bx-ax), p.z-az-t*(bz-az))); } return d; };
(async () => {
  const bad = JSON.parse(fs.readFileSync('reports/playtest/261210-1919/replays/r2-moves-bad.json', 'utf8')); const b = bad[Number(process.argv[2])]; const o = await open(); const car = o.scene.active;
  car.spawn(b.pose, b.sp);
  for (let i = 0; i < b.i + 3; i++) { o.scene.step(ctl(1, 0, -1)); const s = car.state(); if (i % 6 === 0 || s.upright < 0.6 && i % 2 === 0) console.log(i, 'sp', s.speed.toFixed(1), 'up', s.upright.toFixed(2), 'y', s.pose.position.y.toFixed(2), 'vy', s.velocity.y.toFixed(2), 'gnd', s.onGround, 'wall', wallDist(s.pose.position).toFixed(2), 'hd', s.heading.toFixed(2)); }
  o.close();
})();
