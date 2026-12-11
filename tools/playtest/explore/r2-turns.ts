// For junction-route jams: largest direction change along the route (over 8 m chords) and where the car stopped.
import { roadWorld } from './common';
import fs from 'node:fs';
const { graph } = roadWorld();
function openRoute(a: number, b: number) {
  const path = graph.route(a, b); if (path.length < 2) return null; const pts: any[] = [];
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
for (const f of process.argv.slice(2)) {
  const bad = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const b of bad) {
    const r = openRoute(b.a, b.b)!; // resample 4 m
    const s: any[] = [r[0]]; let acc = 0;
    for (let i = 1; i < r.length; i++) { let d = Math.hypot(r[i].x-r[i-1].x, r[i].z-r[i-1].z); let q = r[i-1]; while (acc + d >= 4) { const u = (4 - acc) / d; q = { x: q.x + (r[i].x-q.x)*u, y: 0, z: q.z + (r[i].z-q.z)*u }; s.push(q); d = Math.hypot(r[i].x-q.x, r[i].z-q.z); acc = 0; } acc += d; }
    let maxT = 0, at = 0; for (let i = 2; i < s.length; i++) { const a1 = Math.atan2(s[i-1].z-s[i-2].z, s[i-1].x-s[i-2].x), a2 = Math.atan2(s[i].z-s[i-1].z, s[i].x-s[i-1].x); let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2*Math.PI - d; /* window of 3 chords = 8 m */ const j = Math.min(s.length-1, i+1); const a3 = Math.atan2(s[j].z-s[i].z, s[j].x-s[i].x); let d2 = Math.abs(a3 - a1); if (d2 > Math.PI) d2 = 2*Math.PI - d2; if (d2 > maxT) { maxT = d2; at = i; } }
    const m = /\((-?\d+),(-?\d+)\)/.exec(b.viol); let nearI = -1; if (m) { let bd = 1e9; s.forEach((p, i) => { const d = Math.hypot(p.x-+m[1], p.z-+m[2]); if (d < bd) { bd = d; nearI = i; } }); let loc = 0; for (let i = Math.max(2, nearI-3); i < Math.min(s.length-2, nearI+4); i++) { const a1 = Math.atan2(s[i].z-s[i-2].z, s[i].x-s[i-2].x), a3 = Math.atan2(s[i+2].z-s[i].z, s[i+2].x-s[i].x); let d2 = Math.abs(a3 - a1); if (d2 > Math.PI) d2 = 2*Math.PI - d2; loc = Math.max(loc, d2); } console.log('localTurn@stuck', (loc*57.3).toFixed(0), b.viol.slice(0, 40), 'maxTurn(deg over 8m)', (maxT*57.3).toFixed(0), 'at idx', at, 'stuck idx', nearI, 'of', s.length, 'dist', (Math.hypot(s[at].x - +m[1], s[at].z - +m[2])).toFixed(0)); } else console.log(b.viol, 'maxTurn', (maxT*57.3).toFixed(0), 'at', at, 'of', s.length);
  }
}
