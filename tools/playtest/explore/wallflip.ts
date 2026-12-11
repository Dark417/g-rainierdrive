import fs from 'node:fs';
import { open, roadWorld, ctl, yaw, createRng } from './common';
const { corridor } = roadWorld();
(async () => {
  const o = await open(); const car = o.scene.active;
  const rng = createRng(Number(process.env.SEED ?? 20261210)); const w = corridor.walls; const count = w.length / 4;
  const rows: any[] = []; let done = 0, guard = 0; const HITS = Number(process.env.HITS ?? 100); const SP = Number(process.env.SP ?? 25);
  while (done < HITS) {
    if (++guard > 200000) break;
    const k = Math.floor(rng() * count) * 4; const len = Math.hypot(w[k+2]-w[k], w[k+3]-w[k+1]); if (len < 6) continue;
    const tx = (w[k+2]-w[k])/len, tz = (w[k+3]-w[k+1])/len; const mx = (w[k]+w[k+2])/2, mz = (w[k+1]+w[k+3])/2;
    let nx = -tz, nz = tx; if (!corridor.contains({ x: mx+nx*7, y: 0, z: mz+nz*7 }, 2)) { nx = -nx; nz = -nz; } if (!corridor.contains({ x: mx+nx*7, y: 0, z: mz+nz*7 }, 2)) continue;
    const angle = (30 + rng() * 60) * Math.PI / 180; const sign = rng() < 0.5 ? 1 : -1;
    const heading = Math.atan2(sign*tx*Math.cos(angle) - nx*Math.sin(angle), -(sign*tz*Math.cos(angle) - nz*Math.sin(angle)));
    const pose = { position: { x: mx+nx*7, y: 1, z: mz+nz*7 }, rotation: yaw(heading) };
    car.spawn(pose, SP); let minUp = 1, maxY = 0, flipT = -1;
    for (let i = 0; i < 180; i++) { o.scene.step(ctl(1,0,0)); const s = car.state(); minUp = Math.min(minUp, s.upright); maxY = Math.max(maxY, s.pose.position.y); if (s.upright < 0.3 && flipT < 0) flipT = i; }
    rows.push({ wall: k/4, deg: +(angle*57.3).toFixed(0), minUp: +minUp.toFixed(2), maxY: +maxY.toFixed(2), flipT, final: +car.state().upright.toFixed(2), pose });
    done++;
  }
  const flips = rows.filter(r => r.flipT >= 0);
  console.log('hits', rows.length, 'speed', SP, 'flipped (upright<0.3)', flips.length, 'final upside-down/over 45deg', rows.filter(r => r.final < 0.7).length);
  console.log('flip angles', flips.map(r => r.deg).sort((a,b)=>a-b).join(','));
  fs.writeFileSync(`reports/playtest/261210-1919/replays/explore-wallflip-sp${SP}.json`, JSON.stringify(flips));
  o.close();
})();
