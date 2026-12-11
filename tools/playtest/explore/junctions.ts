import { open, roadWorld, createRng, yaw } from './common';
import { buildLoopRoute } from '../../../src/games/rainier-drive';
import { followRoute } from '../../../src/engine/testkit';
import fs from 'node:fs';
const world = roadWorld(); const { enu, graph, corridor } = world;
const R = Number(process.env.R ?? 1500), K = Number(process.env.K ?? 60), CR = Number(process.env.CRUISE ?? 14);
const nodes = [...graph.nodes.values()].filter(n => Math.hypot(n.pos.x, n.pos.z) < R);
function openRoute(a: number, b: number) {
  const path = graph.route(a, b); if (path.length < 2) return null;
  const pts: any[] = [];
  for (let i = 1; i < path.length; i++) {
    let best: any = null, rev = false;
    for (const e of graph.edges) {
      if (e.from === path[i-1] && e.to === path[i] && (!best || e.length < best.length)) { best = e; rev = false; }
      else if (!e.oneway && e.to === path[i-1] && e.from === path[i] && (!best || e.length < best.length)) { best = e; rev = true; }
    }
    const ps = rev ? best.points.slice().reverse() : best.points;
    for (const p of ps) { const q = pts[pts.length-1]; if (!q || Math.hypot(p.x-q.x,p.z-q.z) > 1e-6) pts.push({ x: p.x, y: 0, z: p.z }); }
  }
  return pts;
}
(async () => {
  const rng = createRng(Number(process.env.SEED ?? 5)); const bad: any[] = []; let ok = 0, nr = 0;
  for (let k = 0; k < K; k++) {
    if (process.env.ONLY && k !== Number(process.env.ONLY)) { rng(); rng(); continue; }
    const a = nodes[Math.floor(rng()*nodes.length)], b = nodes[Math.floor(rng()*nodes.length)];
    if (a === b || Math.hypot(a.pos.x-b.pos.x, a.pos.z-b.pos.z) < 300) continue;
    let ll: any; try { ll = openRoute(a.id, b.id); } catch { nr++; continue; } if (!ll) { nr++; continue; }
    const route = ll;
    const o = await open(); const car = o.scene.active;
    const a0 = route[0], b0 = route[1]; const h = Math.atan2(b0.x-a0.x, -(b0.z-a0.z));
    car.spawn({ position: { x: a0.x, y: 1, z: a0.z }, rotation: yaw(h) }, 0);
    const bot = followRoute(route, { cruise: CR, start: a0 });
    let last = car.state(), viol: string | null = null, still = 0, t = 0, minUp = 1;
    for (; t < 12000 && bot.progress() < 0.999; t++) {
      o.scene.step(bot(last, t)); last = car.state(); minUp = Math.min(minUp, last.upright);
      const p = last.pose.position;
      if (!corridor.contains(p)) { viol = `outside t=${t} (${p.x.toFixed(0)},${p.z.toFixed(0)})`; break; }
      if (last.upright < 0.3) { viol = `upright t=${t}`; break; }
      if (Math.abs(last.speed) < 0.3 && t > 60) { if (++still > 480) { viol = `stuck t=${t} at (${p.x.toFixed(0)},${p.z.toFixed(0)}) prog ${bot.progress().toFixed(3)}`; break; } } else still = 0;
    }
    if (!viol && t >= 12000) viol = `timeout prog ${bot.progress().toFixed(3)}`;
    if (viol && process.env.ONLY) { const dump = (n: string) => { const q = car.state(); console.log(n, "y", q.pose.position.y.toFixed(3), "vy", q.velocity.y.toFixed(3), "ground", q.onGround, "speed", q.speed.toFixed(2), "pos", q.pose.position.x.toFixed(1), q.pose.position.z.toFixed(1)); }; dump("stuck"); o.scene.reset!(); for (let i = 0; i < 90; i++) o.scene.step({throttle:1,brake:0,steer:0,handbrake:0}); dump("after reset+1.5s throttle"); car.spawn({ position: { x: 100, y: 1, z: 100 }, rotation: yaw(0) }, 0); for (let i = 0; i < 90; i++) o.scene.step({throttle:1,brake:0,steer:0,handbrake:0}); dump("teleported to (100,100) +1.5s throttle"); }
    if (viol && process.env.ONLY) { const p = last.pose.position; const ne = graph.nearestEdge(p); console.log("final", JSON.stringify({p, h: last.heading, sp: last.speed, edge: {id: ne.edge.id, name: ne.edge.name, hw: ne.edge.highway, w: ne.edge.width, lanes: ne.edge.lanes, oneway: ne.edge.oneway, len: ne.edge.length, dist: ne.dist, t: ne.t}, route: route.length, a: a.pos, b: b.pos})); }
    if (viol) bad.push({ a: a.id, b: b.id, a0, b0, viol, minUp });
    else ok++;
    console.log(k, viol ?? `ok t=${t} minUp=${minUp.toFixed(2)}`);
    o.close();
  }
  console.log('ok', ok, 'noroute', nr, 'bad', bad.length); console.log(JSON.stringify(bad));
  fs.writeFileSync(`reports/playtest/261210-1801/replays/explore-junctions-${process.env.SEED ?? 5}-${CR}.json`, JSON.stringify(bad));
})();
