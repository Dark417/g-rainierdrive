import { open, ctl, yaw } from './common';
(async () => {
  const o = await open(); const car = o.scene.active;
  const pose = { position: { x: 656.73, y: 0.88, z: 278.26 }, rotation: yaw(-1.9124) };
  car.spawn(pose, 0);
  for (let i = 0; i < 40; i++) { o.scene.step(ctl(0,0,0)); if (i % 10 === 9) { const s = car.state(); console.log('wedge idle', i, 'y', s.pose.position.y.toFixed(3), 'x', s.pose.position.x.toFixed(3), 'vy', s.velocity.y.toFixed(3), 'ground', s.onGround); } }
  // spawn elsewhere on same road, far
  car.spawn({ position: { x: 100, y: 1, z: 100 }, rotation: yaw(0) }, 0);
  for (let i = 0; i < 20; i++) o.scene.step(ctl(1,0,0));
  console.log('elsewhere after 20 ticks throttle', car.state().pose.position.z.toFixed(2), car.state().speed.toFixed(2), car.state().pose.position.y.toFixed(3));
  // back to the aligned pose
  car.spawn({ position: { x: 656.79, y: 1, z: 278.32 }, rotation: yaw(-2.4273) }, 0);
  for (let i = 0; i < 30; i++) { o.scene.step(ctl(1,0,0)); if (i % 10 === 9) { const s = car.state(); console.log('aligned', i, 'y', s.pose.position.y.toFixed(3), 'v', s.speed.toFixed(2), 'ground', s.onGround); } }
  o.close();
})();
