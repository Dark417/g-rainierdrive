import { open, roadWorld, yaw, ctl } from './common';
const { corridor } = roadWorld();
(async () => {
  const o = await open(); const car = o.scene.active;
  const log = (n: string) => { const s = car.state(); console.log(n, 'y', s.pose.position.y.toFixed(3), 'vy', s.velocity.y.toFixed(3), 'speed', s.speed.toFixed(2), 'ground', s.onGround, 'up', s.upright.toFixed(2)); };
  car.spawn({ position: { x: 4399.745816205548, y: 1, z: 11026.531616173328 }, rotation: yaw(0.8289482573879546) }, 0);
  for (let t = 0; t < 5; t++) { o.scene.step(ctl(0, 0, 0)); log('t' + t); }
  for (let t = 0; t < 60; t++) o.scene.step(ctl(1, 0, 0)); log('thr60');
  car.spawn({ position: { x: 4392.15, y: 1, z: 11028.95 }, rotation: yaw(2.83) }, 0);
  for (let t = 0; t < 60; t++) o.scene.step(ctl(1, 0, 0)); log('thr60 after respawn');
  console.log('contains', corridor.contains({ x: 4399.7458, y: 0, z: 11026.53 }, 0.5), corridor.contains({ x: 4399.7458, y: 0, z: 11026.53 }, 0));
  o.close();
})();
