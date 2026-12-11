import { open, game, roadWorld, yaw, ctl } from './common';
const { enu, corridor } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
(async () => {
  const o = await open(); const car = o.scene.active;
  let mx = 0, mz = 0; for (const p of route) { mx = Math.max(mx, Math.abs(p.x)); mz = Math.max(mz, Math.abs(p.z)); }
  console.log('route extent', mx.toFixed(0), mz.toFixed(0), 'n', route.length);
  for (const i of [0, 119, 400, 1032, 1500]) {
    const a = route[i], b = route[i + 1]; const h = Math.atan2(b.x - a.x, -(b.z - a.z));
    car.spawn({ position: { x: a.x, y: 1, z: a.z }, rotation: yaw(h) }, 0);
    for (let t = 0; t < 60; t++) o.scene.step(ctl(1, 0, 0));
    const s = car.state(); console.log(i, a.x.toFixed(0), a.z.toFixed(0), 'y', s.pose.position.y.toFixed(3), 'speed', s.speed.toFixed(2), 'ground', s.onGround);
  }
  o.close();
})();
