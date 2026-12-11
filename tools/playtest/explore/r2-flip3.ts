import fs from 'node:fs';
import { open, roadWorld, ctl } from './common';
const { corridor } = roadWorld(); const w = corridor.walls;
(async () => {
  const f = JSON.parse(fs.readFileSync('reports/playtest/261210-1919/replays/f-fulllock-wall-flip.json', 'utf8'))[Number(process.argv[2] ?? 0)]; const o = await open(); const car = o.scene.active; car.spawn(f.spawn, f.spawnSpeed);
  let prev = f.spawnSpeed;
  for (let i = 0; i < 400; i++) { o.scene.step(ctl(f.throttle, 0, f.steer)); const s = car.state(); if (prev - s.speed > 2) {
      const p = s.pose.position; const h = s.heading; const fx = Math.sin(h), fz = -Math.cos(h); let best: any = { d: 1e9 };
      for (let k = 0; k < w.length; k += 4) { const ax = w[k], az = w[k+1], bx = w[k+2], bz = w[k+3]; const l2 = (bx-ax)**2 + (bz-az)**2 || 1; const t = Math.max(0, Math.min(1, ((p.x-ax)*(bx-ax)+(p.z-az)*(bz-az))/l2)); const d = Math.hypot(p.x+fx*2.3-ax-t*(bx-ax), p.z+fz*2.3-az-t*(bz-az)); if (d < best.d) best = { d, t, len: Math.sqrt(l2), tx: (bx-ax)/Math.sqrt(l2), tz: (bz-az)/Math.sqrt(l2), seg: [ax, az, bx, bz] }; }
      const ang = Math.acos(Math.min(1, Math.abs(fx * best.tx + fz * best.tz))) * 57.3;
      console.log('tick', i, 'speed', prev.toFixed(1), '->', s.speed.toFixed(1), 'pos', p.x.toFixed(1), p.z.toFixed(1), 'nose-to-wall', best.d.toFixed(2), 'angle between heading and wall', (ang).toFixed(0), 'deg', 'wall seg len', best.len.toFixed(1), 't', best.t.toFixed(2), 'vy', s.velocity.y.toFixed(2)); break; } prev = s.speed; }
  o.close();
})();
