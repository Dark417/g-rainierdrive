import { roadWorld } from './common';
import fs from 'node:fs';
const { graph, corridor } = roadWorld();
const r = JSON.parse(fs.readFileSync('reports/playtest/261210-1801/replays/explore-escape.json', 'utf8'));
for (const x of r) { const ne = graph.nearestEdge({ x: x.stuckAt[0], y: 0, z: x.stuckAt[1] }); const e = ne.edge;
  console.log(x.stuckAt.join(','), e.id, e.name, e.highway, 'w', e.width, 'lanes', e.lanes, 'oneway', e.oneway, 'len', e.length.toFixed(0), 't', ne.t.toFixed(2), 'dist', ne.dist.toFixed(1)); }
const narrow = graph.edges.filter(e => e.width <= 4); console.log('edges with width<=4:', narrow.length, 'of', graph.edges.length);
const hw: Record<string, number> = {}; for (const e of narrow) hw[e.highway] = (hw[e.highway] ?? 0) + 1; console.log(hw);
