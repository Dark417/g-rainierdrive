// Which edge pairs overlap only because 1-lane edges grew from 3.6 to 5.5 m? (centre-line distance between old and new half-width sums)
import { roadWorld } from './common';
import { buildCorridor } from '../../../src/engine/world';
const { graph, corridor } = roadWorld();
const g2 = { ...graph, edges: graph.edges.map((e) => (e.lanes <= 1 && e.width === 5.5 ? { ...e, width: 3.5 } : e)) }; const old = buildCorridor(g2 as any, { spawnY: 1 });
const E = graph.edges;
const sample = (e: any) => { const out: any[] = []; for (let i = 0; i + 1 < e.points.length; i++) { const a = e.points[i], b = e.points[i + 1]; const l = Math.hypot(b.x - a.x, b.z - a.z); const n = Math.max(1, Math.ceil(l / 1.5)); for (let k = 0; k < n; k++) out.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n }); } out.push(e.points[e.points.length - 1]); return out; };
const S = E.map(sample); const CELL = 20; const grid = new Map<string, number[]>();
E.forEach((e, i) => { const seen = new Set<string>(); for (const p of S[i]) { const k = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`; if (!seen.has(k)) { seen.add(k); (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); } } });
const oldW = (e: any) => e.lanes <= 1 && e.width >= 5.5 ? 3.6 : e.width;
let pairs = 0, newOverlap = 0; const rows: any[] = []; const done = new Set<string>();
E.forEach((e, i) => { if (!(e.lanes <= 1 && e.width === 5.5)) return;
  const cand = new Set<number>(); for (const p of S[i]) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const j of grid.get(`${Math.floor(p.x / CELL) + dx},${Math.floor(p.z / CELL) + dz}`) ?? []) if (j !== i) cand.add(j);
  for (const j of cand) { const f = E[j]; if (f.from === e.from || f.from === e.to || f.to === e.from || f.to === e.to) continue; const key = i < j ? `${i}-${j}` : `${j}-${i}`; if (done.has(key)) continue; done.add(key);
    let dmin = 1e9, at: any = null; for (const p of S[i]) for (const q of S[j]) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < dmin) { dmin = d; at = p; } }
    const nowOv = dmin < (e.width + f.width) / 2, wasOv = dmin < (oldW(e) + oldW(f) + 0) / 2; // old: link 3.6
    if (nowOv) pairs++; if (nowOv && !wasOv) { newOverlap++; rows.push({ link: e.id, linkHw: e.highway, other: f.id, otherHw: f.highway, otherW: f.width, d: +dmin.toFixed(2), at: `${at.x.toFixed(0)},${at.z.toFixed(0)}`, sameName: e.name && e.name === f.name, bridge: [e.bridge, f.bridge], tunnel: [e.tunnel, f.tunnel] }); } } });
console.log('1-lane edges', E.filter(e => e.lanes <= 1 && e.width === 5.5).length, 'non-adjacent overlapping pairs now', pairs, 'of which new (overlap only since widening)', newOverlap);
for (const r of rows.slice(0, 60)) console.log(JSON.stringify(r));

let opened = 0; const op: any[] = [];
for (const r of rows) { const e = E[r.link], f = E[r.other]; let dmin = 1e9, P: any, Q: any; for (const p of sample(e)) for (const q of sample(f)) { const d = Math.hypot(p.x-q.x, p.z-q.z); if (d < dmin) { dmin = d; P = p; Q = q; } }
  // look for a straight crossing line between the two centre lines that was blocked (outside) before and is open now
  const n = 20; let blockedOld = 0, blockedNew = 0; for (let k = 1; k < n; k++) { const m = { x: P.x + (Q.x-P.x)*k/n, y: 0, z: P.z + (Q.z-P.z)*k/n }; if (!old.contains(m, 0)) blockedOld++; if (!corridor.contains(m, 0)) blockedNew++; }
  if (blockedOld > 0 && blockedNew === 0) { opened++; op.push({ link: r.link, other: r.other, hw: [r.linkHw, r.otherHw], at: r.at, d: r.d, blockedSamplesOld: blockedOld }); } }
console.log('pairs where the straight line between the two centre lines was blocked by a wall before and is fully open now:', opened);
op.forEach((x) => console.log(JSON.stringify(x)));
