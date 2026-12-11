import { open, game, roadWorld, yaw, ctl, createRng } from './common';
import { followRoute } from '../../../src/engine/testkit';
import { placeOnRoute } from '../../../src/engine/core/debug';
const { enu, corridor } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
// same RNG stream as r3-autopilot for given seed; reproduce the failing k's
const SEED = Number(process.env.SEED), CRUISE = Number(process.env.CRUISE), want = (process.env.KS ?? '').split(',').map(Number);
(async () => {
  const rng = createRng(SEED);
  for (let k = 0; k <= Math.max(...want); k++) {
    const i = Math.floor(rng() * (route.length - 2)); const a = route[i], b = route[i + 1];
    const heading = rng() * Math.PI * 2; const off = rng() * 25, dir = rng() * Math.PI * 2;
    let pos = { x: a.x + Math.cos(dir) * off, y: 1, z: a.z + Math.sin(dir) * off };
    const fits = (q: any) => [[2.6,1.1],[2.6,-1.1],[-2.6,1.1],[-2.6,-1.1],[0,0]].every(([f,l]) => corridor.contains({ x: q.x + Math.sin(heading)*f + Math.cos(heading)*l, y: 0, z: q.z - Math.cos(heading)*f + Math.sin(heading)*l }, 0));
    const fit0 = fits(pos); if (!fit0) pos = { x: a.x, y: 1, z: a.z };
    if (!want.includes(k)) continue;
    const o = await open(); const car = o.scene.active;
    car.spawn({ position: pos, rotation: yaw(heading) }, 0);
    for (let t = 0; t < 30; t++) o.scene.step(ctl(0, 0, 0));
    const c0 = car.state(); const spot = placeOnRoute(route, c0.pose.position, c0.heading);
    // distance to route
    let dmin = 1e9; for (let j = 0; j < route.length; j++) dmin = Math.min(dmin, Math.hypot(route[j].x - pos.x, route[j].z - pos.z));
    console.log('k', k, 'i', i, 'fitsOriginal', fit0, 'inCorr', corridor.contains(pos), 'dRoutePts', dmin.toFixed(1), 'after settle y', c0.pose.position.y.toFixed(2), 'ground', c0.onGround, 'placed', !!spot, 'pos', pos.x.toFixed(1), pos.z.toFixed(1), 'h', heading.toFixed(2));
    // does it move with throttle? with reverse?
    for (let t = 0; t < 120; t++) o.scene.step(ctl(1, 0, 0)); const s1 = car.state();
    for (let t = 0; t < 120; t++) o.scene.step(ctl(0, 1, 0)); const s2 = car.state();
    console.log('   throttle speed', s1.speed.toFixed(1), 'reverse speed', s2.speed.toFixed(1), 'up', s2.upright.toFixed(2));
    o.close();
  }
})();
