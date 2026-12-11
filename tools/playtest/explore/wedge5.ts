import { open, ctl, yaw } from './common';
(async () => {
  const o = await open(); const car = o.scene.active;
  const pose = { position: { x: 656.73, y: 0.88, z: 278.26 }, rotation: yaw(-1.9124) };
  car.spawn(pose, 0); for (let i = 0; i < 30; i++) o.scene.step(ctl(0,0,0));
  o.scene.reset!();
  for (let i = 0; i < 240; i++) { o.scene.step(ctl(i < 60 ? 0 : 1, 0, 0)); if (i % 30 === 29) { const s = car.state(); console.log(i, 'x', s.pose.position.x.toFixed(2), 'z', s.pose.position.z.toFixed(2), 'y', s.pose.position.y.toFixed(3), 'hd', s.heading.toFixed(3), 'v', s.speed.toFixed(2), 'vel', s.velocity.x.toFixed(2), s.velocity.y.toFixed(2), s.velocity.z.toFixed(2)); } }
  // does a different input unstick? 
  for (const [n, c] of [['brake/reverse', ctl(0,1,0)], ['steer', ctl(1,0,0.5)]] as const) { const a = car.state().pose.position; for (let i = 0; i < 120; i++) o.scene.step(c); const b = car.state().pose.position; console.log(n, 'moved', Math.hypot(a.x-b.x,a.z-b.z).toFixed(2)); }
  o.close();
})();
