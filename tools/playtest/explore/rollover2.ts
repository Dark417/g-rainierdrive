import { open, roadWorld, ctl } from './common';
const { corridor } = roadWorld();
(async () => {
  const o = await open(); const car = o.scene.active;
  car.spawn({ position: { x: -340.3616867107492, y: 1, z: 312.4804144721614 }, rotation: { x: 0, y: -0.37969430844296537, z: 0, w: 0.925112010588998 } }, 28);
  const w = corridor.walls;
  for (let i = 0; i < 126; i++) { o.scene.step(i < 300 ? (i < 0 ? ctl(1,0,0) : ctl(1,0,0)) : ctl(1,0,0));
    const s = car.state(); const p = s.pose.position;
    if (i >= 96 && i % 2 === 0 || i === 125) { let d = 1e9; for (let k = 0; k < w.length; k += 4) { const ax=w[k],az=w[k+1],bx=w[k+2],bz=w[k+3]; const l2=(bx-ax)**2+(bz-az)**2; const t=Math.max(0,Math.min(1,((p.x-ax)*(bx-ax)+(p.z-az)*(bz-az))/l2)); d=Math.min(d,Math.hypot(p.x-ax-t*(bx-ax),p.z-az-t*(bz-az))); }
      console.log(i, 'up', s.upright.toFixed(2), 'y', p.y.toFixed(2), 'v', s.velocity.x.toFixed(1), s.velocity.y.toFixed(1), s.velocity.z.toFixed(1), 'wallDist', d.toFixed(2), 'hd', s.heading.toFixed(2), 'gnd', s.onGround); } }
  o.close();
})();
