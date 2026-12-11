// Grinding along a wall with the steering held toward it (a player pinning the car on a wall), throttle held.
import fs from 'node:fs';
import { open, roadWorld, ctl, yaw, createRng } from './common';
const { corridor } = roadWorld();
(async () => {
  const o = await open(); const car = o.scene.active; const w = corridor.walls; const count = w.length / 4;
  const SP = Number(process.env.SP ?? 25), HITS = Number(process.env.HITS ?? 150), SEED = Number(process.env.SEED ?? 9), STEER = Number(process.env.STEER ?? 1), TH = Number(process.env.TH ?? 1), ANG = Number(process.env.ANG ?? 20);
  const rng = createRng(SEED); const rows: any[] = []; let done = 0, guard = 0;
  while (done < HITS && ++guard < 100000) {
    const k = Math.floor(rng() * count) * 4; const len = Math.hypot(w[k+2]-w[k], w[k+3]-w[k+1]); if (len < 25) continue;
    const tx = (w[k+2]-w[k])/len, tz = (w[k+3]-w[k+1])/len; const mx = (w[k]+w[k+2])/2, mz = (w[k+1]+w[k+3])/2;
    let nx = -tz, nz = tx; if (!corridor.contains({ x: mx+nx*6, y: 0, z: mz+nz*6 }, 2)) { nx = -nx; nz = -nz; } if (!corridor.contains({ x: mx+nx*6, y: 0, z: mz+nz*6 }, 2)) continue;
    // start 10 m before the middle along the wall, 4 m off it, heading toward the wall at ANG degrees
    const sign = rng() < 0.5 ? 1 : -1; const a = ANG * Math.PI / 180;
    const dx = sign*tx*Math.cos(a) - nx*Math.sin(a), dz = sign*tz*Math.cos(a) - nz*Math.sin(a);
    const pos = { x: mx - sign*tx*10 + nx*4, y: 1, z: mz - sign*tz*10 + nz*4 }; if (!corridor.contains(pos, 1.5)) continue;
    const h = Math.atan2(dx, -dz);
    // steer toward the wall: try the sign that reduces distance; determine by cross product of heading and normal (into wall = -n)
    const cross = dx * (-nz) - dz * (-nx); // >0: wall direction is to one side
    const steer = STEER * Math.sign(cross) * (process.env.AWAY ? -1 : 1);
    car.spawn({ position: pos, rotation: yaw(h) }, SP); let minUp = 1, flipT = -1;
    for (let i = 0; i < 360; i++) { o.scene.step(ctl(TH, 0, steer)); const u = car.state().upright; minUp = Math.min(minUp, u); if (u < 0.3 && flipT < 0) { flipT = i; break; } }
    rows.push({ wall: k/4, pose: { position: pos, rotation: yaw(h) }, sp: SP, steer, flipT, minUp }); done++;
  }
  const flips = rows.filter(r => r.flipT >= 0);
  console.log(`grind sp${SP} ang${ANG} steer${STEER} throttle${TH}${process.env.AWAY ? ' AWAY' : ''} seed${SEED}: runs ${rows.length} flips ${flips.length}`);
  fs.writeFileSync(`reports/playtest/261210-1919/replays/r2-grind-sp${SP}-a${ANG}-s${STEER}-t${TH}${process.env.AWAY ? '-away' : ''}-seed${SEED}.json`, JSON.stringify(flips));
  o.close();
})();
