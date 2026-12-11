import { open, roadWorld, yaw, ctl } from './common';
const { corridor, graph } = roadWorld();
(async () => {
  const o = await open(); const car = o.scene.active;
  const P = { x: 4399.745816205548, z: 11026.531616173328 };
  const w = corridor.walls; let near: any[] = [];
  for (let k = 0; k < w.length; k += 4) { const mx = (w[k]+w[k+2])/2, mz = (w[k+1]+w[k+3])/2; const d = Math.hypot(mx-P.x, mz-P.z); if (d < 8) near.push({ d: +d.toFixed(2), seg: [w[k].toFixed(1), w[k+1].toFixed(1), w[k+2].toFixed(1), w[k+3].toFixed(1)] }); }
  console.log('walls within 8 m of spawn', near.length, JSON.stringify(near.slice(0, 6)));
  const ne = graph.nearestEdge({ x: P.x, y: 0, z: P.z }); console.log('nearest edge', ne.edge.id, ne.edge.highway, ne.edge.width, 'dist', ne.dist.toFixed(1));
  const log = (n: string) => { const s = car.state(); console.log(n, 'y', s.pose.position.y.toFixed(3), 'vy', s.velocity.y.toFixed(3), 'speed', s.speed.toFixed(2), 'ground', s.onGround, 'pos', s.pose.position.x.toFixed(1), s.pose.position.z.toFixed(1)); };
  car.spawn({ position: { x: P.x, y: 1, z: P.z }, rotation: yaw(0.83) }, 0);
  for (let t = 0; t < 120; t++) o.scene.step(ctl(0, 0, 0)); log('idle 2s');
  o.scene.reset!(); for (let t = 0; t < 60; t++) o.scene.step(ctl(1, 0, 0)); log('after R + 1s throttle');
  // spawn at a free place far away
  car.spawn({ position: { x: 100, y: 1, z: 100 }, rotation: yaw(0) }, 0); for (let t = 0; t < 60; t++) o.scene.step(ctl(1, 0, 0)); log('spawn (100,100) +1s');
  o.close();
})();
