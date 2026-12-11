import { open, roadWorld, yaw, ctl } from './common';
const { corridor } = roadWorld();
(async () => {
  const P = { x: 1464.5, y: 1, z: 1789.4 }, h = 2.2; const o = await open(); const car = o.scene.active;
  const w = corridor.walls; const near: any[] = [];
  for (let k = 0; k < w.length; k += 4) { const ax = w[k], az = w[k+1], bx = w[k+2], bz = w[k+3]; const dx = bx-ax, dz = bz-az; const l2 = dx*dx+dz*dz; const t = Math.max(0, Math.min(1, ((P.x-ax)*dx+(P.z-az)*dz)/(l2||1))); const d = Math.hypot(P.x-ax-t*dx, P.z-az-t*dz); if (d < 9) near.push({ d: +d.toFixed(2), seg: [ax,az,bx,bz].map(v => +v.toFixed(1)) }); }
  console.log(near.sort((a, b) => a.d - b.d).slice(0, 8).map(n => JSON.stringify(n)).join('\n'));
  for (const [name, f] of [['throttle straight', ctl(1,0,0)], ['reverse', ctl(0,1,0)], ['throttle lock L', ctl(1,0,-1)], ['throttle lock R', ctl(1,0,1)]] as const) {
    car.spawn({ position: P, rotation: yaw(h) }, 0); for (let t = 0; t < 30; t++) o.scene.step(ctl(0,0,0));
    const a = car.state().pose.position; for (let t = 0; t < 180; t++) o.scene.step(f); const s = car.state();
    console.log(name, 'moved', Math.hypot(s.pose.position.x - a.x, s.pose.position.z - a.z).toFixed(1), 'speed', s.speed.toFixed(1), 'h', s.heading.toFixed(2));
  }
  o.close();
})();
