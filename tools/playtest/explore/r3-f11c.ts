import { open, roadWorld, ctl } from './common';
const { corridor, graph } = roadWorld();
(async () => {
  const o = await open(); const car = o.scene.active;
  for (const p of [{x:1895.7,y:1,z:17921.5},{x:2183.6,y:1,z:7700.9},{x:1174.8,y:1,z:21122.6}]) {
    const vp = corridor.nearestValidPose(p); car.spawn(vp, 0);
    const ne = graph.nearestEdge({ x: p.x, y: 0, z: p.z });
    for (let i = 0; i < 60; i++) o.scene.step(ctl(1, 0, 0));
    const a = car.state().pose.position;
    for (let i = 0; i < 180; i++) o.scene.step(ctl(0, 1, 0));
    const b = car.state();
    console.log('edge', ne.edge.id, ne.edge.highway, 'len', ne.edge.length.toFixed(1), 'w', ne.edge.width, 't', ne.t.toFixed(2), 'reverse moved', Math.hypot(b.pose.position.x - a.x, b.pose.position.z - a.z).toFixed(1), 'speed', b.speed.toFixed(1));
  }
  o.close();
})();
