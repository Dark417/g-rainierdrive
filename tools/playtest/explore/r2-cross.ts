// Drive straight across from carriageway A to the antiparallel carriageway B at pairs that only overlap since the links got wider.
import { open, roadWorld, ctl, yaw } from './common';
const { graph, corridor } = roadWorld();
const pairs: [number, number][] = [[1435, 4470], [4998, 4470], [4121, 1422], [4690, 4692], [4690, 1530], [2676, 2679], [4190, 4692]];
const dToEdge = (e: any, p: any) => { let best = 1e9; for (let i = 0; i + 1 < e.points.length; i++) { const a = e.points[i], b = e.points[i + 1]; const l2 = (b.x-a.x)**2 + (b.z-a.z)**2 || 1; const t = Math.max(0, Math.min(1, ((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/l2)); best = Math.min(best, Math.hypot(p.x-a.x-t*(b.x-a.x), p.z-a.z-t*(b.z-a.z))); } return best; };
(async () => {
  const o = await open(); const car = o.scene.active;
  for (const [ia, ib] of pairs) {
    const A = graph.edges[ia], B = graph.edges[ib]; let dmin = 1e9, P: any, Q: any;
    const samp = (e: any) => { const r: any[] = []; for (let i = 0; i + 1 < e.points.length; i++) { const a = e.points[i], b = e.points[i+1]; const n = Math.max(1, Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/1)); for (let k = 0; k <= n; k++) r.push({ x: a.x+(b.x-a.x)*k/n, z: a.z+(b.z-a.z)*k/n }); } return r; };
    for (const p of samp(A)) for (const q of samp(B)) { const d = Math.hypot(p.x-q.x, p.z-q.z); if (d < dmin) { dmin = d; P = p; Q = q; } }
    // start 6 m behind P on the perpendicular line, aimed at Q (so the car body is fully on A before crossing)
    const ux = (Q.x-P.x)/dmin, uz = (Q.z-P.z)/dmin; const s = { x: P.x - ux*3, z: P.z - uz*3 }; const h = Math.atan2(ux, -uz);
    car.spawn({ position: { x: s.x, y: 1, z: s.z }, rotation: yaw(h) }, 4);
    let minDB = 1e9, out = 0; for (let t = 0; t < 360; t++) { o.scene.step(ctl(0.6, 0, 0)); const p = car.state().pose.position; minDB = Math.min(minDB, dToEdge(B, p)); if (!corridor.contains(p, 0)) out++; }
    const f = car.state().pose.position;
    console.log(`A${ia}/B${ib}`, 'gap d', dmin.toFixed(2), 'closest approach to B centre line', minDB.toFixed(2), 'final dist to B', dToEdge(B, f).toFixed(2), 'to A', dToEdge(A, f).toFixed(2), 'ticks outside', out, 'speed', car.state().speed.toFixed(1));
  }
  o.close();
})();
