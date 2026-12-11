import { game, roadWorld } from './common';
import fs from 'node:fs';
const { enu, corridor, graph } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
const f = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
for (const c of f) {
  let best = 1e9, bi = 0; route.forEach((p, i) => { const d = Math.hypot(p.x-c.pos.x, p.z-c.pos.z); if (d < best) { best = d; bi = i; } });
  const p = route[bi]; let blocked = 0; for (let u = 0; u <= 1; u += 0.02) if (!corridor.contains({ x: c.pos.x + (p.x-c.pos.x)*u, y: 0, z: c.pos.z + (p.z-c.pos.z)*u }, 0)) blocked++;
  const ne = graph.nearestEdge(c.pos); const nr = graph.nearestEdge({ x: p.x, y: 0, z: p.z });
  console.log(JSON.stringify({ car: c.pos, routeD: +best.toFixed(1), samplesOutsideOnLine: blocked + '/51', carEdge: [ne.edge.id, ne.edge.name, ne.edge.highway, ne.edge.oneway], routeEdge: [nr.edge.id, nr.edge.name, nr.edge.highway, nr.edge.oneway] }));
}
