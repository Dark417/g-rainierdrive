// Round 2 F3: autopilot placement (placeOnRoute) + followRoute from random poses near the loop.
import { open, game, roadWorld, yaw, createRng } from './common';
import { followRoute } from '../../../src/engine/testkit';
import { placeOnRoute } from '../../../src/engine/core/debug';
import fs from 'node:fs';
const { enu, corridor } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
const N = Number(process.env.N ?? 30), SEED = Number(process.env.SEED ?? 11), CRUISE = Number(process.env.CRUISE ?? 22), TICKS = Number(process.env.TICKS ?? 3000);
(async () => {
  const rng = createRng(SEED); const bad: any[] = []; let placed = 0;
  for (let k = 0; k < N; k++) {
    const i = Math.floor(rng() * (route.length - 2)); const a = route[i], b = route[i + 1];
    const along = Math.atan2(b.x - a.x, -(b.z - a.z));
    // random heading (uniform), random offset 0..25 m, keep inside corridor else offset 0
    const heading = rng() * Math.PI * 2; const off = rng() * 25, dir = rng() * Math.PI * 2;
    let pos = { x: a.x + Math.cos(dir) * off, y: 1, z: a.z + Math.sin(dir) * off };
    const fits = (q: any) => [[2.6,1.1],[2.6,-1.1],[-2.6,1.1],[-2.6,-1.1],[0,0]].every(([f,l]) => corridor.contains({ x: q.x + Math.sin(heading)*f + Math.cos(heading)*l, y: 0, z: q.z - Math.cos(heading)*f + Math.sin(heading)*l }, 0));
    if (!fits(pos)) pos = { x: a.x, y: 1, z: a.z };
    const o = await open(); const car = o.scene.active;
    car.spawn({ position: pos, rotation: yaw(heading) }, 0);
    for (let t = 0; t < 30; t++) o.scene.step({ throttle: 0, brake: 0, steer: 0, handbrake: 0 });
    const c0 = car.state(); const spot = placeOnRoute(route, c0.pose.position, c0.heading);
    if (spot) { placed++; car.spawn({ position: { ...spot.position, y: c0.pose.position.y }, rotation: spot.rotation }, 0); }
    const bot = followRoute(route, { cruise: CRUISE, start: car.state().pose.position });
    let last = car.state(), dist = 0, viol: string | null = null, minUp = 1;
    for (let t = 0; t < TICKS && !viol; t++) {
      o.scene.step(bot(last, t)); const s = car.state(); dist += Math.hypot(s.pose.position.x - last.pose.position.x, s.pose.position.z - last.pose.position.z); last = s; minUp = Math.min(minUp, s.upright);
      if (!corridor.contains(s.pose.position)) viol = `outside t=${t}`; else if (s.upright < 0.3) viol = `upright t=${t}`;
    }
    const ok = !viol && dist > TICKS / 60 * 8 && bot.progress() > 0.005;
    console.log(k, JSON.stringify({ i, heading: +heading.toFixed(2), off: +off.toFixed(1), placed: !!spot, dist: +dist.toFixed(0), prog: +bot.progress().toFixed(3), speed: +last.speed.toFixed(1), viol, ok }));
    if (!ok) bad.push({ i, pos, heading, placed: !!spot, dist, viol });
    o.close();
  }
  console.log('bad', bad.length, 'of', N, 'placed', placed);
  fs.writeFileSync(`reports/playtest/261210-2039/replays/r2-autopilot-${SEED}.json`, JSON.stringify(bad));
})();
