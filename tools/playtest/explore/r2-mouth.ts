// Is the 4th Avenue mouth (edge 1346, 5.5 m, from Denny Way at (-11,213)) passable for a driver who approaches heading west?
import { open, roadWorld, ctl, yaw } from './common';
import { followRoute } from '../../../src/engine/testkit';
const { corridor } = roadWorld();
const out: string[] = []; let tries = 0, ok = 0;
(async () => {
  const route = [{ x: -11, y: 0, z: 213 }, { x: -8, y: 0, z: 219 }, { x: -4, y: 0, z: 223 }, { x: 6, y: 0, z: 231 }, { x: 17, y: 0, z: 241 }, { x: 40, y: 0, z: 262 }];
  const o = await open(); const car = o.scene.active;
  for (const x0 of [5, 10, 16]) for (const z0 of [208, 211, 214, 217]) for (const v of [3, 6]) for (const st of [-1, -0.5, 0.5, 1]) for (const n of [30, 60, 90]) {
    tries++;
    car.spawn({ position: { x: x0, y: 1, z: z0 }, rotation: yaw(-Math.PI / 2) }, v);
    let good = false;
    for (let t = 0; t < 420 && !good; t++) {
      const s = car.state();
      const inp = t < n ? ctl(0.3, 0, st) : followRoute(route, { cruise: 6, start: s.pose.position })(s, t);
      o.scene.step(inp);
      const p = car.state().pose.position; if (p.x > 17 && p.z > 238 && corridor.contains(p, 0)) good = true;
    }
    if (good) { ok++; if (out.length < 5) out.push(JSON.stringify({ x0, z0, v, st, n })); }
  }
  console.log('tries', tries, 'passed into 4th Ave', ok, out.join(' '));
  o.close();
})();
