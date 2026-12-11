import { open, roadWorld, yaw } from './common';
import { followRoute } from '../../../src/engine/testkit';
const { graph, corridor } = roadWorld();
function openRoute(a: number, b: number) {
  const path = graph.route(a, b); const pts: any[] = [];
  for (let i = 1; i < path.length; i++) { let best: any = null, rev = false;
    for (const e of graph.edges) { if (e.from === path[i-1] && e.to === path[i] && (!best || e.length < best.length)) { best = e; rev = false; } else if (!e.oneway && e.to === path[i-1] && e.from === path[i] && (!best || e.length < best.length)) { best = e; rev = true; } }
    for (const p of (rev ? best.points.slice().reverse() : best.points)) { const q = pts[pts.length-1]; if (!q || Math.hypot(p.x-q.x,p.z-q.z) > 1e-6) pts.push({ x: p.x, y: 0, z: p.z }); } }
  return pts;
}
(async () => {
  const route = openRoute(4773758829, 244284889); const a0 = route[0], b0 = route[1];
  for (const cruise of [8, 14, 22, 30]) {
    const o = await open(); const car = o.scene.active; car.spawn({ position: { x: a0.x, y: 1, z: a0.z }, rotation: yaw(Math.atan2(b0.x-a0.x, -(b0.z-a0.z))) }, 0);
    const bot = followRoute(route, { cruise, start: a0 }); let last = car.state(), t = 0, still = 0, viol = '';
    for (; t < 12000 && bot.progress() < 0.999; t++) { o.scene.step(bot(last, t)); last = car.state(); if (Math.abs(last.speed) < 0.3 && t > 60) { if (++still > 480) { viol = 'stuck'; break; } } else still = 0; if (!corridor.contains(last.pose.position)) { viol = 'outside'; break; } }
    console.log('round1 f-link-jam route cruise', cruise, 'ticks', t, 'progress', bot.progress().toFixed(3), viol || 'ok'); o.close();
  }
})();
