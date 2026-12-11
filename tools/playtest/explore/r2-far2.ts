import { open, game, roadWorld, yaw, ctl } from './common';
const { enu, corridor } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
(async () => {
  const o = await open(); const car = o.scene.active;
  const a = route[400], b = route[401]; const h = Math.atan2(b.x - a.x, -(b.z - a.z));
  const log = (n: string) => { const s = car.state(); console.log(n, 'y', s.pose.position.y.toFixed(3), 'vy', s.velocity.y.toFixed(3), 'speed', s.speed.toFixed(2), 'ground', s.onGround); };
  for (const off of [0, 3, 8, 15]) {
    car.spawn({ position: { x: a.x + Math.cos(h) * 0 + off, y: 1, z: a.z }, rotation: yaw(h) }, 0);
    for (let t = 0; t < 30; t++) o.scene.step(ctl(0, 0, 0)); log('idle30 off ' + off + ' in ' + corridor.contains({ x: a.x + off, y: 0, z: a.z }, 0.5));
    for (let t = 0; t < 60; t++) o.scene.step(ctl(1, 0, 0)); log('thr60');
  }
  o.close();
})();
