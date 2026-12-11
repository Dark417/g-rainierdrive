import { roadWorld } from './common';
const { graph, corridor } = roadWorld();
const e = graph.edges[4494]; const pts = e.points;
// walk along edge, report free half-width left/right via contains
let s = 0;
for (let i = 1; i < pts.length; i++) {
  const a = pts[i-1], b = pts[i]; const L = Math.hypot(b.x-a.x, b.z-a.z); const dx = (b.x-a.x)/L, dz = (b.z-a.z)/L;
  for (let d = 0; d < L; d += 2) {
    const x = a.x + dx*d, z = a.z + dz*d; let l = 0, r = 0;
    while (l < 10 && corridor.contains({ x: x + dz*l*-1*-1*0 + (-dz)*l*-1, y: 0, z: z + (dx)*l*-1 }, 0)) l += 0.1; // right of travel? sign irrelevant
    while (r < 10 && corridor.contains({ x: x - (-dz)*r*-1, y: 0, z: z - (dx)*r*-1 }, 0)) r += 0.1;
    console.log((s + d).toFixed(0).padStart(3), `(${x.toFixed(1)},${z.toFixed(1)})`, 'width', (l + r).toFixed(1), 'sides', l.toFixed(1), r.toFixed(1));
  }
  s += L;
}
