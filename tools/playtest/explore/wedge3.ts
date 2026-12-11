import { open, roadWorld, ctl, yaw } from './common';
(async () => {
  const o = await open(); const car = o.scene.active;
  for (const [x,z,h] of [[656.73,278.26,-2.4306],[656.73,278.26,-2.43+0.1],[656.73,278.26,-2.43-0.1],[658.5,276.2,-2.4306],[660.3,274.3,-2.4306],[655.5,279.7,-2.4306]]) {
    car.spawn({ position: { x, y: 1, z }, rotation: yaw(h) }, 0);
    for (let i = 0; i < 20; i++) o.scene.step(ctl(0,0,0));
    const a = car.state().pose.position;
    for (let i = 0; i < 180; i++) o.scene.step(ctl(1,0,0));
    const b = car.state().pose.position;
    console.log(x, z, h.toFixed(2), 'moved', Math.hypot(b.x-a.x, b.z-a.z).toFixed(1), 'speed', car.state().speed.toFixed(1));
  }
  o.close();
})();
