import { open, roadWorld, ctl, yaw } from './common';
import { followRoute } from '../../../src/engine/testkit';
const { corridor } = roadWorld();
(async () => {
  const E = { x: -11, z: 213 }; const phiEnd = Math.atan2(6, 3), phiStart = Math.PI;
  for (const r of [5, 6, 7, 8, 10, 12]) for (const cruise of [3, 5, 8]) {
    // build arc backwards
    const pts: any[] = [{ x: E.x, y: 0, z: E.z }]; const N = 60; let x = E.x, z = E.z;
    for (let i = 0; i < N; i++) { const phi = phiEnd + (phiStart - phiEnd) * (i / N); const ds = r * Math.abs(phiStart - phiEnd) / N; x -= ds * Math.cos(phi); z -= ds * Math.sin(phi); pts.unshift({ x, y: 0, z }); }
    const first = pts[0]; for (let k = 1; k <= 8; k++) pts.unshift({ x: first.x + 4 * k, y: 0, z: first.z });
    // continue on 4th Ave
    pts.push({ x: -8, y: 0, z: 219 }, { x: -4, y: 0, z: 223 }, { x: 6, y: 0, z: 231 }, { x: 17, y: 0, z: 241 }, { x: 40, y: 0, z: 262 });
    const inside = pts.every(p => corridor.contains(p, -0.5)); // route centre well inside?
    const o = await open(); const car = o.scene.active;
    const a = pts[0], b = pts[1]; car.spawn({ position: { x: a.x, y: 1, z: a.z }, rotation: yaw(Math.atan2(b.x - a.x, -(b.z - a.z))) }, cruise);
    const bot = followRoute(pts, { cruise, start: a }); let good = false, minC = 9, t = 0, last = car.state();
    for (; t < 1500 && !good; t++) { o.scene.step(bot(last, t)); last = car.state(); const p = last.pose.position; if (p.x > 17 && p.z > 238 && corridor.contains(p, 0)) good = true; }
    console.log('r', r, 'cruise', cruise, 'pathInCorridor', inside, 'enteredStreet', good, 't', t, 'end', last.pose.position.x.toFixed(1), last.pose.position.z.toFixed(1), 'v', last.speed.toFixed(1));
    o.close();
  }
})();
