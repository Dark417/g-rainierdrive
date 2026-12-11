import { ShapeUtils, Vector2 } from 'three';
import { roadWorld } from './common';
const { corridor } = roadWorld();
const area = (r: { x: number; y: number }[]) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i+1)%r.length]; a += p.x*q.y - q.x*p.y; } return Math.abs(a)/2; };
let bad = 0, total = 0; const worst: any[] = [];
const inTri = (t: Vector2[], x: number, y: number) => { const [a,b,c] = t; const d1=(x-b.x)*(a.y-b.y)-(a.x-b.x)*(y-b.y), d2=(x-c.x)*(b.y-c.y)-(b.x-c.x)*(y-c.y), d3=(x-a.x)*(c.y-a.y)-(c.x-a.x)*(y-a.y); const neg=d1<0||d2<0||d3<0, pos=d1>0||d2>0||d3>0; return !(neg&&pos); };
let pi = 0;
for (const poly of corridor.polygons) {
  const rings = poly.map(r => r.map(p => new Vector2(p.x, p.z)));
  const outerA = area(rings[0]), holesA = rings.slice(1).reduce((s, r) => s + area(r), 0);
  const want = outerA - holesA;
  const tris = ShapeUtils.triangulateShape(rings[0], rings.slice(1));
  const flat = [...rings[0], ...rings.slice(1).flat()];
  let got = 0; for (const t of tris) got += area([flat[t[0]], flat[t[1]], flat[t[2]]]);
  total++;
  if (Math.abs(got - want) > Math.max(1, 0.002 * want)) { bad++; worst.push({ i: pi, rings: rings.length, verts: flat.length, want: +want.toFixed(0), got: +got.toFixed(0), lostPct: +(100*(want-got)/want).toFixed(1), bbox: [Math.min(...rings[0].map(v=>v.x)), Math.min(...rings[0].map(v=>v.y)), Math.max(...rings[0].map(v=>v.x)), Math.max(...rings[0].map(v=>v.y))].map(Math.round) }); }
  pi++;
}
console.log('polygons', total, 'with lost/extra area', bad); console.log(JSON.stringify(worst.sort((a,b)=>b.want-a.want).slice(0, 12)));
