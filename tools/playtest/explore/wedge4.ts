import { open, ctl, yaw } from './common';
(async () => {
  for (const variant of ['fresh', 'afterTries']) {
    const o = await open(); const car = o.scene.active;
    const pose = { position: { x: 656.73, y: 0.88, z: 278.26 }, rotation: yaw(-1.9124) };
    if (variant === 'afterTries') { car.spawn(pose, 0); for (let i = 0; i < 300; i++) o.scene.step(ctl(1,0,1)); }
    car.spawn(pose, 0); for (let i = 0; i < 30; i++) o.scene.step(ctl(0,0,0));
    console.log(variant, 'stuck state speed', car.state().speed.toFixed(2), 'pos', car.state().pose.position.x.toFixed(2), car.state().pose.position.z.toFixed(2), 'y', car.state().pose.position.y.toFixed(2));
    o.scene.reset!(); 
    const r = car.state(); console.log(' right after reset', r.pose.position.x.toFixed(2), r.pose.position.z.toFixed(2), r.pose.position.y.toFixed(2), 'hd', r.heading.toFixed(2));
    for (let i = 0; i < 60; i++) o.scene.step(ctl(0,0,0));
    const a = car.state().pose.position; for (let i = 0; i < 180; i++) o.scene.step(ctl(1,0,0));
    const b = car.state().pose.position; console.log(' after reset moved', Math.hypot(b.x-a.x,b.z-a.z).toFixed(1), 'speed', car.state().speed.toFixed(1), 'upright', car.state().upright.toFixed(2));
    // reset again while sitting
    o.scene.reset!(); for (let i = 0; i < 60; i++) o.scene.step(ctl(0,0,0)); const c = car.state().pose.position; for (let i = 0; i < 180; i++) o.scene.step(ctl(1,0,0)); const d = car.state().pose.position;
    console.log(' 2nd reset moved', Math.hypot(d.x-c.x,d.z-c.z).toFixed(1));
    o.close();
  }
})();
