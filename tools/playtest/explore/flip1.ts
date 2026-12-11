import { open, game, roadWorld, yaw } from './common';
import { followRoute } from '../../../src/engine/testkit';
const { enu, corridor } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
const idx = Number(process.argv[2]);
(async () => {
  const o = await open(); const car = o.scene.active;
  const a = route[idx], b = route[idx+1]; const h = Math.atan2(b.x-a.x, -(b.z-a.z)) + Math.PI;
  car.spawn({ position: { x: a.x, y: 1, z: a.z }, rotation: yaw(h) }, 0);
  const bot = followRoute(route, { start: a });
  let last = car.state();
  for (let t = 0; t < 2400; t++) {
    const inp = bot(last, t); o.scene.step(inp); last = car.state();
    if (t % 200 === 0) { const p = last.pose.position; let d = 1e9; for (const r of route) d = Math.min(d, Math.hypot(r.x-p.x, r.z-p.z));
      console.log(t, 'pos', p.x.toFixed(0), p.z.toFixed(0), 'v', last.speed.toFixed(1), 'hd', last.heading.toFixed(2), 'distToRoute', d.toFixed(0), 'prog', bot.progress().toFixed(4), 'in', corridor.contains(p), 'in', JSON.stringify(inp.throttle.toFixed(1))); }
  }
  o.close();
})();
