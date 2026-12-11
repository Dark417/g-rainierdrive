import { open, roadWorld, ctl } from './common';
const { graph, corridor } = roadWorld();
(async () => {
  const [x, z] = [656.73, 278.26];
  const ne = graph.nearestEdge({ x, y: 0, z });
  console.log('edge', ne.edge.id, JSON.stringify(ne.edge.points.map(p => [+p.x.toFixed(1), +p.z.toFixed(1)])));
  // neighbours
  for (const e of graph.edges) if (e.id !== ne.edge.id && e.points.some(p => Math.hypot(p.x - x, p.z - z) < 25)) console.log('near', e.id, e.name, e.highway, e.oneway, e.width, e.lanes, e.bridge, e.tunnel, JSON.stringify(e.points.map(p => [+p.x.toFixed(1), +p.z.toFixed(1)]).slice(0,8)));
  const w = corridor.walls; const near: number[][] = [];
  for (let i = 0; i < w.length; i += 4) if (Math.hypot((w[i]+w[i+2])/2 - x, (w[i+1]+w[i+3])/2 - z) < 12) near.push([w[i],w[i+1],w[i+2],w[i+3]].map(v => +v.toFixed(2)));
  console.log('walls within 12m', JSON.stringify(near));
  // try to reproduce: place car there stopped and try throttle/reverse
  const o = await open(); const car = o.scene.active;
  for (const h of [-1.91, -1.91 + Math.PI]) {
    car.spawn({ position: { x, y: 1, z }, rotation: { x:0, y: Math.sin(-h/2), z:0, w: Math.cos(-h/2) } }, 0);
    for (let i = 0; i < 20; i++) o.scene.step(ctl(0,0,0));
    const p0 = car.state().pose.position;
    for (let i = 0; i < 120; i++) o.scene.step(ctl(1,0,0));
    const p1 = car.state().pose.position; const s = car.state();
    console.log('heading', h.toFixed(2), 'throttle 2s moved', Math.hypot(p1.x-p0.x, p1.z-p0.z).toFixed(1), 'speed', s.speed.toFixed(1));
  }
  o.close();
})();
