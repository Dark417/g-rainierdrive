import { roadWorld } from './common';
const { graph, corridor } = roadWorld();
const [cx, cz] = [Number(process.argv[2]), Number(process.argv[3])];
const R = Number(process.argv[4] ?? 25);
for (const e of graph.edges) { if (e.points.some(p => Math.hypot(p.x-cx, p.z-cz) < R)) console.log('edge', e.id, e.name, e.highway, 'w', e.width, 'lanes', e.lanes, 'oneway', e.oneway, 'from', e.from, 'to', e.to, 'pts', e.points.filter(p => Math.hypot(p.x-cx,p.z-cz)<R+15).map(p => `${p.x.toFixed(0)},${p.z.toFixed(0)}`).join(' ')); }
// ASCII map of corridor.contains around the point, 1 m cells, 2 m step
for (let z = cz - R; z <= cz + R; z += 1.5) { let row = ''; for (let x = cx - R; x <= cx + R; x += 1) row += corridor.contains({ x, y: 0, z }, 0) ? (Math.hypot(x-cx,z-cz) < 0.8 ? 'X' : '.') : '#'; console.log(row); }
