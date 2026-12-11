// Whole loop with followRoute: finishes? max lateral deviation from the route polyline, min upright, max |vy|, ground loss ticks, max y jump.
import { open, game, roadWorld } from './common';
import { followRoute } from '../../../src/engine/testkit';
const { enu, corridor } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
function distToRoute(p: any, hint: number, all = false) { let best = 1e9, bi = hint; for (let i = all ? 0 : Math.max(0, hint - 30); i < (all ? route.length - 1 : Math.min(route.length - 1, hint + 400)); i++) { const a = route[i], b = route[i + 1]; const dx = b.x - a.x, dz = b.z - a.z; const l2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)); const d = Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz); if (d < best) { best = d; bi = i; } } return { d: best, i: bi }; }
(async () => {
  const cruise = Number(process.argv[2]);
  const o = await open(); const car = o.scene.active;
  const bot = followRoute(route, { cruise, start: car.state().pose.position });
  let last = car.state(), dist = 0, still = 0, viol: string | null = null, t = 0, maxDev = 0, devAt = '', hint = 0, minUp = 1, maxVy = 0, noGround = 0, maxDy = 0, maxAir = 0, air = 0, over3 = 0, maxSp = 0, sumSp = 0;
  for (; t < 200000 && bot.progress() < 0.999; t++) {
    o.scene.step(bot(last, t)); const s = car.state(); dist += Math.hypot(s.pose.position.x - last.pose.position.x, s.pose.position.z - last.pose.position.z);
    maxDy = Math.max(maxDy, Math.abs(s.pose.position.y - last.pose.position.y)); maxVy = Math.max(maxVy, Math.abs(s.velocity.y)); minUp = Math.min(minUp, s.upright); maxSp = Math.max(maxSp, s.speed); sumSp += s.speed;
    if (!s.onGround) { noGround++; air++; maxAir = Math.max(maxAir, air); } else air = 0;
    last = s; let r = distToRoute(s.pose.position, hint); if (r.d > 3) r = distToRoute(s.pose.position, hint, true); hint = r.i; if (r.d > maxDev) { maxDev = r.d; devAt = `${s.pose.position.x.toFixed(0)},${s.pose.position.z.toFixed(0)} t=${t}`; } if (r.d > 3) over3++;
    if (!corridor.contains(s.pose.position)) { viol = `outside t=${t} ${s.pose.position.x.toFixed(0)},${s.pose.position.z.toFixed(0)}`; break; }
    if (s.upright < 0.3) { viol = `upright t=${t}`; break; }
    if (Math.abs(s.speed) < 0.3) { if (++still > 600) { viol = `stuck t=${t} at ${s.pose.position.x.toFixed(0)},${s.pose.position.z.toFixed(0)} prog ${bot.progress().toFixed(3)}`; break; } } else still = 0;
  }
  console.log(JSON.stringify({ cruise, ticks: t, simMin: +(t / 3600).toFixed(1), dist: +dist.toFixed(0), progress: +bot.progress().toFixed(4), avgSpeed: +(sumSp / t).toFixed(1), maxSp: +maxSp.toFixed(1), maxDev: +maxDev.toFixed(2), devAt, ticksOver3m: over3, minUp: +minUp.toFixed(3), maxVy: +maxVy.toFixed(2), maxDyPerTick: +maxDy.toFixed(3), noGroundTicks: noGround, maxAirTicks: maxAir, viol }));
  o.close();
})();
