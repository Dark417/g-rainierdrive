import { roadWorld } from './common';
const { graph } = roadWorld();
for (const [x, z] of [[-11, 217], [693, 1298]]) {
  const ne = graph.nearestEdge({ x, y: 0, z }); const e = ne.edge;
  const nb = graph.edges.filter(q => q.from === e.from || q.to === e.from || q.from === e.to || q.to === e.to).map(q => `${q.id}:${q.highway}:w${q.width}`);
  console.log(x, z, 'edge', e.id, e.highway, 'w', e.width, 'oneway', e.oneway, 'dist', ne.dist.toFixed(1), 't', ne.t.toFixed(2), 'neighbours', nb.join(' '));
}
