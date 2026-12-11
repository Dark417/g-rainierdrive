// 60 random downtown routes (no turn > 120 deg), followRoute cruise 14 (env CRUISE). Same method as playtest-regression-p1, other seeds.
import { open, roadWorld, yaw, createRng, ctl } from './common';
import { followRoute } from '../../../src/engine/testkit';
import fs from 'node:fs';
const { graph, corridor } = roadWorld();
function openRoute(a: number, b: number, maxTurn: number): any[] | null {
  const path = graph.route(a, b); if (path.length < 2) return null; const best = new Map<string, { len: number; pts: any[] }>();
  const put = (k: string, len: number, pts: any[]) => { const o = best.get(k); if (!o || len < o.len) best.set(k, { len, pts }); };
  for (const e of graph.edges) { put(`${e.from},${e.to}`, e.length, e.points); if (!e.oneway) put(`${e.to},${e.from}`, e.length, e.points.slice().reverse()); }
  const pts: any[] = []; let prev: any[] | null = null;
  for (let i = 1; i < path.length; i++) { const e = best.get(`${path[i - 1]},${path[i]}`); if (!e) return null;
    if (prev) { const p0 = prev[prev.length - 2], p1 = prev[prev.length - 1], q1 = e.pts[1]; const turn = Math.atan2(q1.x - p1.x, -(q1.z - p1.z)) - Math.atan2(p1.x - p0.x, -(p1.z - p0.z)); if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > maxTurn) return null; }
    prev = e.pts; for (const p of e.pts) { const q = pts[pts.length - 1]; if (!q || Math.hypot(p.x - q.x, p.z - q.z) > 1e-6) pts.push({ x: p.x, y: 0, z: p.z }); } }
  return pts;
}
(async () => {
  const SEED = Number(process.env.SEED ?? 101), CRUISE = Number(process.env.CRUISE ?? 14), WANT = Number(process.env.N ?? 60);
  const rng = createRng(SEED); const nodes = [...graph.nodes.values()].filter(n => Math.hypot(n.pos.x, n.pos.z) < 1500);
  const o = await open(); const car = o.scene.active; const bad: any[] = []; let done = 0, fin = 0, outside = 0, flips = 0, maxJump = 0, lostGround = 0;
  for (let g = 0; done < WANT && g < 2000; g++) {
    const a = nodes[Math.floor(rng() * nodes.length)], b = nodes[Math.floor(rng() * nodes.length)]; if (Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < 300) continue;
    const route = openRoute(a.id, b.id, 120 * Math.PI / 180); if (!route) continue; done++;
    let length = 0; for (let i = 1; i < route.length; i++) length += Math.hypot(route[i].x - route[i-1].x, route[i].z - route[i-1].z);
    const maxTicks = Math.max(12000, Math.ceil(length / 4 * 60)); const p0 = route[0], p1 = route[1];
    car.spawn({ position: { x: p0.x, y: 1, z: p0.z }, rotation: yaw(Math.atan2(p1.x - p0.x, -(p1.z - p0.z))) }, 0);
    const bot = followRoute(route, { cruise: CRUISE, start: p0 }); let s = car.state(), slow = 0, result = 'timeout', lastY = s.pose.position.y, air = 0;
    for (let t = 0; t < maxTicks; t++) {
      if (bot.progress() >= 0.999) { result = 'finished'; break; }
      const inp = bot(s, t); o.scene.step(inp); s = car.state();
      if (t > 60) { maxJump = Math.max(maxJump, Math.abs(s.pose.position.y - lastY)); air = s.onGround ? 0 : air + 1; if (air === 30) lostGround++; } lastY = s.pose.position.y;
      if (!corridor.contains(s.pose.position)) { outside++; result = 'outside'; break; } if (s.upright < 0.3) { flips++; result = 'flip'; break; }
      slow = inp.throttle > 0.5 && Math.abs(s.speed) < 0.5 ? slow + 1 : 0; if (slow >= 300) { result = `stuck at ${s.pose.position.x.toFixed(0)},${s.pose.position.z.toFixed(0)}`; break; }
    }
    if (result === 'finished') fin++; else bad.push({ from: a.id, to: b.id, result, len: Math.round(length), a: p0, b: route[route.length - 1] });
  }
  console.log(JSON.stringify({ seed: SEED, cruise: CRUISE, routes: done, finished: fin, bad: bad.length, outside, flips, maxYjumpPerTick: +maxJump.toFixed(3), airborne30ticks: lostGround })); console.log(bad.map(b => JSON.stringify(b)).join('\n'));
  fs.writeFileSync(`reports/playtest/261210-2039/replays/r3-routes-${SEED}-c${CRUISE}.json`, JSON.stringify(bad)); o.close();
})();
