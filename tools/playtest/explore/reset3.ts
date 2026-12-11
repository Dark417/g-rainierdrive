import { open, ctl, roadWorld } from './common';
(async () => {
  const o = await open(); const car = o.scene.active; const { graph } = roadWorld();
  const e = graph.edges.find(e => e.length > 300)!; const p = e.points[Math.floor(e.points.length/2)];
  for (const [label, n, steer, hb] of [['slide25',30,1,1],['slide25',60,-1,1],['coast-spin',20,1,0]] as const) {
    car.spawn({ position: { x: p.x, y: 1, z: p.z }, rotation: { x:0,y:0,z:0,w:1 } }, 28);
    for (let i = 0; i < 20; i++) o.scene.step(ctl(1,0,0));
    for (let i = 0; i < n; i++) o.scene.step(ctl(1,0,steer,hb));
    const pre = car.state();
    o.scene.reset!();
    const log: string[] = [];
    for (let i = 0; i < 300; i++) { o.scene.step(ctl(0,0,0)); if (i % 30 === 29) { const s = car.state(); log.push(`${s.speed.toFixed(2)}`); } }
    console.log(label, n, 'pre speed', pre.speed.toFixed(1), 'in-corr', roadWorld().corridor.contains(pre.pose.position), 'after:', log.join(' '));
  }
  o.close();
})();
