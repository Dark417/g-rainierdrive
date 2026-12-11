import { open, game, roadWorld } from './common';
import { followRoute } from '../../../src/engine/testkit';
const { enu, corridor } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
(async () => {
  const cruise = Number(process.argv[2]);
  const o = await open(); const car = o.scene.active;
  const bot = followRoute(route, { cruise, start: car.state().pose.position });
  let last = car.state(), dist = 0, still = 0, viol: string | null = null; let t = 0;
  for (; t < 160000 && bot.progress() < 0.999; t++) {
    o.scene.step(bot(last, t)); const s = car.state(); dist += Math.hypot(s.pose.position.x-last.pose.position.x, s.pose.position.z-last.pose.position.z); last = s;
    if (!corridor.contains(s.pose.position)) { viol = `outside t=${t} ${s.pose.position.x.toFixed(0)},${s.pose.position.z.toFixed(0)}`; break; }
    if (s.upright < 0.3) { viol = `upright t=${t}`; break; }
    if (Math.abs(s.speed) < 0.3) { if (++still > 600) { viol = `stuck t=${t} at ${s.pose.position.x.toFixed(0)},${s.pose.position.z.toFixed(0)} prog ${bot.progress().toFixed(3)}`; break; } } else still = 0;
  }
  console.log(JSON.stringify({ cruise, ticks: t, dist: +dist.toFixed(0), progress: +bot.progress().toFixed(4), viol }));
  o.close();
})();
