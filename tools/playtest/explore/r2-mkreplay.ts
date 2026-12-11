import fs from 'node:fs';
import { open, roadWorld, yaw } from './common';
import { followRoute, replayBot } from '../../../src/engine/testkit';
const { graph } = roadWorld(); const R = 'reports/playtest/261210-1919/replays/';
function openRoute(a: number, b: number) { const path = graph.route(a, b); const pts: any[] = [];
  for (let i = 1; i < path.length; i++) { let best: any = null, rev = false; for (const e of graph.edges) { if (e.from === path[i-1] && e.to === path[i] && (!best || e.length < best.length)) { best = e; rev = false; } else if (!e.oneway && e.to === path[i-1] && e.from === path[i] && (!best || e.length < best.length)) { best = e; rev = true; } }
    for (const p of (rev ? best.points.slice().reverse() : best.points)) { const q = pts[pts.length-1]; if (!q || Math.hypot(p.x-q.x,p.z-q.z) > 1e-6) pts.push({ x: p.x, y: 0, z: p.z }); } } return pts; }
(async () => {
  const [name, a, b, cruise] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), Number(process.argv[5] ?? 14)];
  const route = openRoute(a, b); const a0 = route[0], b0 = route[1]; const spawn = { position: { x: a0.x, y: 1, z: a0.z }, rotation: yaw(Math.atan2(b0.x-a0.x, -(b0.z-a0.z))) };
  const o = await open(); const car = o.scene.active; car.spawn(spawn, 0); const bot = followRoute(route, { cruise, start: a0 }); let last = car.state(); const inputs: any[] = []; let still = 0, t = 0;
  for (; t < 12000; t++) { const i = bot(last, t); inputs.push(i); o.scene.step(i); last = car.state(); if (Math.abs(last.speed) < 0.3 && t > 60) { if (++still > 480) break; } else still = 0; }
  const end = last.pose.position; o.close();
  const o2 = await open(); const c2 = o2.scene.active; c2.spawn(spawn, 0); const rb = replayBot({ seed: 0, scene: 'corridor', spawn, inputs }); let l2 = c2.state(); for (let k = 0; k < inputs.length; k++) { o2.scene.step(rb(l2, k)); l2 = c2.state(); }
  console.log(name, 'ticks', t, 'end', end.x.toFixed(1), end.z.toFixed(1), 'replay end', l2.pose.position.x.toFixed(1), l2.pose.position.z.toFixed(1), 'progress', bot.progress().toFixed(3)); o2.close();
  fs.writeFileSync(R + name + '.json', JSON.stringify({ seed: 0, scene: 'corridor', spawn, note: `followRoute(route nodes ${a} -> ${b}, cruise ${cruise}), spawn speed 0`, end, ticks: t, inputs }));
})();
