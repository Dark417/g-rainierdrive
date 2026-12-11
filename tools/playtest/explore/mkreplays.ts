import fs from 'node:fs';
import { open, game, roadWorld, yaw } from './common';
import { followRoute, replayBot } from '../../../src/engine/testkit';
const R = 'reports/playtest/261210-1919/replays/';
const { graph, enu } = roadWorld();
function openRoute(a: number, b: number) {
  const path = graph.route(a, b); const pts: any[] = [];
  for (let i = 1; i < path.length; i++) { let best: any = null, rev = false;
    for (const e of graph.edges) { if (e.from === path[i-1] && e.to === path[i] && (!best || e.length < best.length)) { best = e; rev = false; } else if (!e.oneway && e.to === path[i-1] && e.from === path[i] && (!best || e.length < best.length)) { best = e; rev = true; } }
    for (const p of (rev ? best.points.slice().reverse() : best.points)) { const q = pts[pts.length-1]; if (!q || Math.hypot(p.x-q.x,p.z-q.z) > 1e-6) pts.push({ x: p.x, y: 0, z: p.z }); } }
  return pts;
}
async function record(route: any[], opts: any, spawn: any, ticks: number, stopStill: boolean) {
  const o = await open(); const car = o.scene.active; car.spawn(spawn, 0);
  const bot = followRoute(route, opts); let last = car.state(); const inputs: any[] = []; let still = 0, t = 0;
  for (; t < ticks; t++) { const i = bot(last, t); inputs.push(i); o.scene.step(i); last = car.state(); if (stopStill) { if (Math.abs(last.speed) < 0.3 && t > 60) { if (++still > 480) break; } else still = 0; } }
  const end = last.pose.position; o.close(); return { inputs, end, t };
}
(async () => {
  // F2: link jam
  const route = openRoute(4773758829, 244284889); const a0 = route[0], b0 = route[1]; const h = Math.atan2(b0.x-a0.x, -(b0.z-a0.z));
  const spawn = { position: { x: a0.x, y: 1, z: a0.z }, rotation: yaw(h) };
  const rec = await record(route, { cruise: 14, start: a0 }, spawn, 12000, true);
  fs.writeFileSync(R + 'f-link-jam.json', JSON.stringify({ seed: 0, scene: 'corridor', spawn, note: 'followRoute(route nodes 4773758829 -> 244284889, cruise 14, start = route[0]); spawn speed 0; jams at ~(656.7, 278.3) on Bell Street link (edge 4494) at tick ~1048; recordedEnd', end: rec.end, ticks: rec.t, inputs: rec.inputs }));
  // verify with replayBot
  const o = await open(); const car = o.scene.active; car.spawn(spawn, 0); const rb = replayBot({ seed: 0, scene: 'corridor', spawn, inputs: rec.inputs }); let last = car.state();
  for (let t = 0; t < rec.inputs.length; t++) { o.scene.step(rb(last, t)); last = car.state(); }
  console.log('replay end', last.pose.position.x.toFixed(2), last.pose.position.z.toFixed(2), 'speed', last.speed.toFixed(2), 'recorded end', rec.end.x.toFixed(2), rec.end.z.toFixed(2)); o.close();
  // F3: against the flow
  const loop = game.routes.loop.map((p) => enu.toLocal(p)); const out: any[] = [];
  for (const idx of [0, 300]) { const a = loop[idx], b = loop[idx+1]; const hh = Math.atan2(b.x-a.x, -(b.z-a.z)) + Math.PI; const sp = { position: { x: a.x, y: 1, z: a.z }, rotation: yaw(hh) };
    const r = await record(loop, { start: a }, sp, 2400, false); out.push({ seed: 0, scene: 'corridor', spawn: sp, routeIndex: idx, note: 'followRoute(game.routes.loop, {start: spawn}) with the car facing against the loop', ticks: 2400, end: r.end, inputs: r.inputs }); }
  fs.writeFileSync(R + 'f-autopilot-against-flow.json', JSON.stringify(out));
})();
