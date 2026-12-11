import { open, roadWorld, ctl, yaw } from './common';
const { graph } = roadWorld();
(async () => {
  const o = await open(); const car = o.scene.active; const e = graph.edges[4494]; const pts = e.points;
  const L = Math.hypot(pts[1].x-pts[0].x, pts[1].z-pts[0].z); const h = Math.atan2(pts[1].x-pts[0].x, -(pts[1].z-pts[0].z));
  for (const back of [0, 5, 10, 20]) for (const sp of [0, 3, 8]) for (const off of [0, 0.3, -0.3]) {
    // place `back` metres before the edge start along the incoming direction, lateral offset
    const dx = Math.sin(h), dz = -Math.cos(h);
    const x = pts[0].x - dx*back + (-dz)*off*-1, z = pts[0].z - dz*back + dx*off*-1;
    car.spawn({ position: { x: x + dx*2, y: 1, z: z + dz*2 }, rotation: yaw(h) }, sp);
    let maxd = 0; const p0 = pts[0];
    for (let i = 0; i < 360; i++) { o.scene.step(ctl(1,0,0)); const p = car.state().pose.position; maxd = Math.max(maxd, Math.hypot(p.x-p0.x, p.z-p0.z)); }
    console.log('back', back, 'speed', sp, 'off', off, 'got to', maxd.toFixed(1), 'm into link (edge len 38.7)');
  }
  o.close();
})();
