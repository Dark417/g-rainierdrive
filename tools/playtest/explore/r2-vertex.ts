// Drive at wall vertices (all angles) at speed, head-on within +-40 degrees of the vertex direction. Count flips by interior angle class.
import fs from 'node:fs';
import { open, roadWorld, ctl, yaw, createRng } from './common';
const { corridor } = roadWorld();
(async () => {
  const o = await open(); const car = o.scene.active; const w = corridor.walls, count = w.length / 4; const rng = createRng(Number(process.env.SEED ?? 5));
  const SP = Number(process.env.SP ?? 28), N = Number(process.env.N ?? 600);
  const cls: Record<string, { n: number; flips: number }> = {}; const flips: any[] = []; let done = 0, guard = 0;
  while (done < N && ++guard < 200000) {
    const i = Math.floor(rng() * count), j = (i + 1) % count; if (Math.hypot(w[i*4+2]-w[j*4], w[i*4+3]-w[j*4+1]) > 0.01) continue;
    const vx = w[i*4+2], vz = w[i*4+3]; const ax = w[i*4]-vx, az = w[i*4+1]-vz, bx = w[j*4+2]-vx, bz = w[j*4+3]-vz; const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); if (la < 4 || lb < 4) continue;
    const ang = Math.acos((ax*bx+az*bz)/(la*lb)) * 57.3; const cross = ax * bz - az * bx;
    // approach from a random direction in the open space; try angle sweep until the start point is inside the corridor
    const a0 = rng() * Math.PI * 2; const sx = vx + Math.cos(a0) * 10, sz = vz + Math.sin(a0) * 10; if (!corridor.contains({ x: sx, y: 0, z: sz }, 2)) continue;
    // the line from start to vertex must stay in the corridor until 0.5 m before
    let clear = true; for (let u = 0; u < 0.95; u += 0.05) if (!corridor.contains({ x: sx + (vx-sx)*u, y: 0, z: sz + (vz-sz)*u }, 0.5)) { clear = false; break; } if (!clear) continue;
    const dx = vx - sx, dz = vz - sz; const h = Math.atan2(dx, -dz) + (rng() - 0.5) * 0.7;
    const pose = { position: { x: sx, y: 1, z: sz }, rotation: yaw(h) }; car.spawn(pose, SP); let ft = -1, minUp = 1;
    for (let t = 0; t < 150; t++) { o.scene.step(ctl(1, 0, 0)); const u = car.state().upright; minUp = Math.min(minUp, u); if (u < 0.3) { ft = t; break; } }
    const key = (ang < 60 ? '<60' : ang < 120 ? '60-120' : '>120') + (cross > 0 ? ' A' : ' B'); const c = (cls[key] ??= { n: 0, flips: 0 }); c.n++; if (ft >= 0) { c.flips++; flips.push({ vertex: [vx, vz], angDeg: +ang.toFixed(0), side: cross > 0 ? 'A' : 'B', pose, spawnSpeed: SP, throttle: 1, steer: 0, flipTick: ft }); } done++;
  }
  console.log('speed', SP, 'seed', process.env.SEED ?? 5, 'tests', done); console.table(cls); fs.writeFileSync(`reports/playtest/261210-1919/replays/r2-vertex-sp${SP}-seed${process.env.SEED ?? 5}.json`, JSON.stringify(flips)); o.close();
})();
