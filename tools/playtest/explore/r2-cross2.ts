// For pairs that only touch since the 1-lane widening: drive from road A straight at road B, in the old-width corridor and in the shipped one.
import { createPhysicsWorld } from '../../../src/engine/sim';
import { createCar } from '../../../src/engine/vehicle';
import { carPhysics } from '../../../src/games/rainier-drive/car-physics';
import { buildCorridor } from '../../../src/engine/world';
import { roadWorld, ctl, yaw, game } from './common';
import fs from 'node:fs';
const { graph, corridor, enu } = roadWorld(); const loop = game.routes.loop.map((p: any) => enu.toLocal(p)); const loopD = (p: any) => Math.min(...loop.map((q: any) => Math.hypot(q.x-p.x, q.z-p.z)));
const g2 = { ...graph, edges: graph.edges.map((e) => (e.lanes <= 1 && e.width === 5.5 ? { ...e, width: 3.5 } : e)) }; const old = buildCorridor(g2 as any, { spawnY: 1 });
const pairs: [number, number][] = [[42,3206],[60,1478],[61,1873],[89,1227],[93,3206],[1223,3206],[1263,1716],[1271,1573],[1435,4470],[1439,1688],[1439,3600],[1541,4719],[1602,3126],[1698,1955],[1711,2132],[1871,1474],[2323,4089],[3479,5076],[3600,4986],[4121,1422],[4183,1480],[4190,3126],[4190,3134],[4190,3131],[4998,4470],[5088,4717],[5178,1480]];
const samp = (e: any) => { const r: any[] = []; for (let i = 0; i + 1 < e.points.length; i++) { const a = e.points[i], b = e.points[i+1]; const n = Math.max(1, Math.ceil(Math.hypot(b.x-a.x,b.z-a.z))); for (let k = 0; k <= n; k++) r.push({ x: a.x+(b.x-a.x)*k/n, z: a.z+(b.z-a.z)*k/n }); } return r; };
const dToEdge = (e: any, p: any) => { let best = 1e9; for (let i = 0; i + 1 < e.points.length; i++) { const a = e.points[i], b = e.points[i + 1]; const l2 = (b.x-a.x)**2 + (b.z-a.z)**2 || 1; const t = Math.max(0, Math.min(1, ((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/l2)); best = Math.min(best, Math.hypot(p.x-a.x-t*(b.x-a.x), p.z-a.z-t*(b.z-a.z))); } return best; };
async function drive(cor: any, A: any, B: any, P: any, Q: any, d: number) {
  const physics = await createPhysicsWorld(); cor.addColliders(physics); const car = createCar(physics, carPhysics);
  const ux = (Q.x-P.x)/d, uz = (Q.z-P.z)/d; const h = Math.atan2(ux, -uz); const best: number[] = [];
  for (const back of [3, 5]) { car.spawn({ position: { x: P.x - ux*back, y: 1, z: P.z - uz*back }, rotation: yaw(h) }, 3); let minB = 1e9;
    for (let t = 0; t < 300; t++) { physics.step(); car.applyInput(ctl(0.5, 0, 0)); car.postStep?.(); const p = car.state().pose.position; minB = Math.min(minB, dToEdge(B, p)); } best.push(minB); }
  physics.dispose(); return Math.min(...best);
}
(async () => {
  let oldReach = 0, newReach = 0; const evid: any[] = []; const lines: string[] = [];
  for (const [ia, ib] of pairs) { const A = graph.edges[ia], B = graph.edges[ib]; let dmin = 1e9, P: any, Q: any; for (const p of samp(A)) for (const q of samp(B)) { const d = Math.hypot(p.x-q.x, p.z-q.z); if (d < dmin) { dmin = d; P = p; Q = q; } }
    const o = await drive(old, A, B, P, Q, dmin), n = await drive(corridor, A, B, P, Q, dmin); if (o < 1.5) oldReach++; if (n < 1.5) { newReach++; const ux = (Q.x-P.x)/dmin, uz = (Q.z-P.z)/dmin; evid.push({ roadA: ia, roadB: ib, highways: [A.highway, B.highway], from: { x: P.x - ux*3, z: P.z - uz*3 }, heading: Math.atan2(ux, -uz), spawnPose: { position: { x: P.x - ux*3, y: 1, z: P.z - uz*3 }, rotation: yaw(Math.atan2(ux, -uz)) }, spawnSpeed: 3, inputs: 'throttle=0.5 steer=0 for 300 ticks', closestToBCentreNew: +n.toFixed(2), closestToBCentreOldWidth: +o.toFixed(2), metresFromLoopRoute: +loopD(P).toFixed(0) }); }
    lines.push(`A${ia} ${A.highway} -> B${ib} ${B.highway} at ${P.x.toFixed(0)},${P.z.toFixed(0)} centre gap ${dmin.toFixed(1)}: closest to B centre line old ${o.toFixed(1)} m, new ${n.toFixed(1)} m`); }
  lines.forEach(l => console.log(l)); fs.writeFileSync('reports/playtest/261210-1919/replays/f-links-open-paths.json', JSON.stringify(evid, null, 1)); evid.forEach(e => console.log('open path', e.roadA, e.roadB, e.highways.join('/'), 'loop distance', e.metresFromLoopRoute)); console.log('reached B centre line (<1.5 m): old corridor', oldReach, 'new corridor', newReach, 'of', pairs.length);
})();
