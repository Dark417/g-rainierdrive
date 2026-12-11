import fs from 'node:fs';
import { open, roadWorld, ctl } from './common';
const { corridor } = roadWorld(); const w = corridor.walls;
const wallDist = (p: any) => { let d = 1e9; for (let k = 0; k < w.length; k += 4) { const ax = w[k], az = w[k+1], bx = w[k+2], bz = w[k+3]; if (Math.abs(ax - p.x) > 60 && Math.abs(bx - p.x) > 60) continue; const l2 = (bx-ax)**2 + (bz-az)**2 || 1; const t = Math.max(0, Math.min(1, ((p.x-ax)*(bx-ax)+(p.z-az)*(bz-az))/l2)); d = Math.min(d, Math.hypot(p.x-ax-t*(bx-ax), p.z-az-t*(bz-az))); } return d; };
(async () => {
  const all = JSON.parse(fs.readFileSync('reports/playtest/261210-1919/replays/f-fulllock-wall-flip.json', 'utf8'));
  for (const idx of [2, 4, 8, 10, 1, 9]) { const f = all[idx]; const o = await open(); const car = o.scene.active; car.spawn(f.spawn, f.spawnSpeed); let minD = 1e9, tMin = 0, lastContact = -1, maxLat = 0, maxRoll = 0;
    for (let i = 0; i <= f.reproducedFlipTick; i++) { o.scene.step(ctl(f.throttle, 0, f.steer)); const s = car.state(); const d = wallDist(s.pose.position); if (d < minD) { minD = d; tMin = i; } if (d < 1.05) lastContact = i; const h = s.heading; const lat = Math.abs(s.velocity.x * Math.cos(h) + s.velocity.z * Math.sin(h)); maxLat = Math.max(maxLat, lat); }
    const s = car.state(); console.log('case', idx, `sp${f.spawnSpeed} steer${f.steer} thr${f.throttle}`, 'flip tick', f.reproducedFlipTick, 'min wall dist (centre) over run', minD.toFixed(2), '@', tMin, 'last tick with wall <1.05 m', lastContact, 'speed at flip', s.speed.toFixed(1), 'max lateral speed', maxLat.toFixed(1)); o.close(); }
})();
