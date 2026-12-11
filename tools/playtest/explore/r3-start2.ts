import { game, roadWorld } from './common';
const { enu, corridor, graph } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
const P = { x: 126, z: 96 }; let bi = 0, bd = 1e9; route.forEach((q, i) => { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < bd) { bd = d; bi = i; } });
console.log('nearest route idx', bi, bd.toFixed(1), route.slice(Math.max(0, bi - 3), bi + 4).map(q => `${q.x.toFixed(0)},${q.z.toFixed(0)}`).join(' | '));
const a = route[bi], b = route[bi + 1]; const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
for (const d of [-40, -30, -20, -10, 0, 10, 20]) { const p = { x: a.x + dx / l * d, y: 0, z: a.z + dz / l * d }; const ne = graph.nearestEdge(p); console.log('along', d, 'contains', corridor.contains(p), 'nearest edge', ne.edge.id, ne.edge.highway, ne.dist.toFixed(1)); }
