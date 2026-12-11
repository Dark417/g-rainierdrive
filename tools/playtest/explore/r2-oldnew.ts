import { roadWorld } from './common';
import { buildCorridor } from '../../../src/engine/world';
const { graph, corridor } = roadWorld();
const g2 = { ...graph, edges: graph.edges.map((e) => (e.lanes <= 1 && e.width === 5.5 ? { ...e, width: 3.5 } : e)) };
const t0 = Date.now(); const old = buildCorridor(g2 as any, { spawnY: 1 }); console.log('old-width corridor built in', Date.now() - t0, 'ms; polygons old', old.polygons.length, 'new', corridor.polygons.length);
const pairs: [number, number][] = [[1435, 4470], [4998, 4470], [4121, 1422], [4690, 4692], [4690, 1530], [2676, 2679], [4190, 4692]];
const samp = (e: any) => { const r: any[] = []; for (let i = 0; i + 1 < e.points.length; i++) { const a = e.points[i], b = e.points[i+1]; const n = Math.max(1, Math.ceil(Math.hypot(b.x-a.x,b.z-a.z))); for (let k = 0; k <= n; k++) r.push({ x: a.x+(b.x-a.x)*k/n, z: a.z+(b.z-a.z)*k/n }); } return r; };
for (const [ia, ib] of pairs) { const A = graph.edges[ia], B = graph.edges[ib]; let dmin = 1e9, P: any, Q: any; for (const p of samp(A)) for (const q of samp(B)) { const d = Math.hypot(p.x-q.x, p.z-q.z); if (d < dmin) { dmin = d; P = p; Q = q; } }
  const m = { x: (P.x+Q.x)/2, y: 0, z: (P.z+Q.z)/2 }; console.log(`A${ia}(${A.highway} ${A.name}) B${ib}(${B.highway})`, 'gap', dmin.toFixed(2), 'mid contains old', old.contains(m, 0), 'new', corridor.contains(m, 0), 'at', m.x.toFixed(0), m.z.toFixed(0)); }
// global: how many sampled points along every edge pair midpoints... count tiles where connectivity changed: polygons count
const holes = (c: any) => c.polygons.reduce((n: number, p: any) => n + p.length - 1, 0); console.log('holes old', holes(old), 'new', holes(corridor));
const pip = (ring: any[], x: number, z: number) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) c = !c; } return c; };
const inPoly = (poly: any[][], x: number, z: number) => pip(poly[0], x, z) && !poly.slice(1).some((h) => pip(h, x, z));
const groups = new Map<number, number[]>();
old.polygons.forEach((op, oi) => { const p = op[0][0]; const ni = corridor.polygons.findIndex((np) => inPoly(np, p.x, p.z)); if (ni < 0) console.log('old polygon', oi, 'start not in any new polygon'); (groups.get(ni) ?? groups.set(ni, []).get(ni)!).push(oi); });
for (const [ni, ois] of groups) if (ois.length > 1) for (const oi of ois) { const r = old.polygons[oi][0]; let sx = 0, sz = 0; for (const p of r) { sx += p.x; sz += p.z; } const area = Math.abs(r.reduce((s: number, p: any, i: number) => { const q = r[(i+1)%r.length]; return s + p.x*q.z - q.x*p.z; }, 0) / 2); console.log('merged: old polygon', oi, 'into new', ni, 'centre', (sx/r.length).toFixed(0), (sz/r.length).toFixed(0), 'outer ring area m2', area.toFixed(0), 'pts', r.length); }
const area = (r: any[]) => Math.abs(r.reduce((s: number, p: any, i: number) => { const q = r[(i+1)%r.length]; return s + p.x*q.z - q.x*p.z; }, 0) / 2);
let closed = 0; const rowsC: string[] = [];
for (const poly of old.polygons) for (const h of poly.slice(1)) { let sx = 0, sz = 0; for (const p of h) { sx += p.x; sz += p.z; } const c = { x: sx / h.length, y: 0, z: sz / h.length }; if (corridor.contains(c, 0) ) { closed++; const ne = graph.nearestEdge(c); rowsC.push(`hole closed: centre ${c.x.toFixed(0)},${c.z.toFixed(0)} area ${area(h).toFixed(0)} m2 nearest edge ${ne.edge.id} ${ne.edge.highway} ${ne.edge.name}`); } }
console.log('old holes now filled (centroid inside corridor):', closed); rowsC.slice(0, 20).forEach((r) => console.log(r));
const holeList = []; let fully = 0, shrunkAreaOld = 0, fullArea = 0; const rowsF: string[] = [];
for (const poly of old.polygons) for (const h of poly.slice(1)) { let sx = 0, sz = 0; for (const p of h) { sx += p.x; sz += p.z; } const c = { x: sx / h.length, y: 0, z: sz / h.length };
  // sample the hole interior on a grid and see how much is open in the new corridor
  let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9; for (const p of h) { minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); minz = Math.min(minz, p.z); maxz = Math.max(maxz, p.z); }
  let inHole = 0, nowOpen = 0; for (let x = minx; x <= maxx; x += 2) for (let z = minz; z <= maxz; z += 2) if (pip(h, x, z)) { inHole++; if (corridor.contains({ x, y: 0, z }, 0)) nowOpen++; }
  if (inHole > 0 && nowOpen / inHole > 0.9) { fully++; fullArea += area(h); const ne = graph.nearestEdge(c); rowsF.push(`hole fully filled: centre ${c.x.toFixed(0)},${c.z.toFixed(0)} area ${area(h).toFixed(0)} m2 (${(nowOpen/inHole*100).toFixed(0)}%) nearest ${ne.edge.id} ${ne.edge.highway} ${ne.edge.name}`); } }
console.log('old holes now >90% open:', fully, 'total area', fullArea.toFixed(0)); rowsF.slice(0, 25).forEach((r) => console.log(r));
