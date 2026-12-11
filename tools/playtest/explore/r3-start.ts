import { game, roadWorld } from './common';
const { enu, corridor, graph } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
const a = route[0], b = route[1]; const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
console.log('route0', a.x.toFixed(1), a.z.toFixed(1), 'next', b.x.toFixed(1), b.z.toFixed(1), 'len', l.toFixed(1));
for (const d of [-30, -20, -12, -8, -4, 0, 4, 10]) console.log('offset along', d, 'contains', corridor.contains({ x: a.x + dx / l * d, y: 0, z: a.z + dz / l * d }));
const ne = graph.nearestEdge({ x: a.x, y: 0, z: a.z }); console.log('edge', ne.edge.id, ne.edge.highway, ne.edge.name, 'w', ne.edge.width, 't', ne.t.toFixed(3), 'len', ne.edge.length.toFixed(1));
console.log('route end', route[route.length - 1].x.toFixed(1), route[route.length - 1].z.toFixed(1));
