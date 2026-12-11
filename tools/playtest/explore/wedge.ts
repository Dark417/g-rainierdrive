import { open, roadWorld, ctl, yaw } from './common';
const { corridor } = roadWorld();
(async () => {
  const o = await open(); const car = o.scene.active;
  const pose = { position: { x: 656.73, y: 0.88, z: 278.26 }, rotation: yaw(-1.9124) };
  const tries: [string, any][] = [['reverse straight', ctl(0,1,0)], ['reverse steer+', ctl(0,1,1)], ['reverse steer-', ctl(0,1,-1)], ['forward steer+', ctl(1,0,1)], ['forward steer-', ctl(1,0,-1)]];
  for (const [name, c] of tries) {
    car.spawn(pose, 0);
    for (let i = 0; i < 30; i++) o.scene.step(ctl(0,0,0));
    const p0 = car.state().pose.position; let far = 0;
    for (let i = 0; i < 300; i++) { o.scene.step(c); const p = car.state().pose.position; far = Math.max(far, Math.hypot(p.x-p0.x,p.z-p0.z)); }
    const s = car.state();
    console.log(name, 'max displacement', far.toFixed(1), 'speed', s.speed.toFixed(2), 'heading', s.heading.toFixed(2));
  }
  // alternating reverse/forward wiggle (what a person would do)
  car.spawn(pose, 0); for (let i = 0; i < 30; i++) o.scene.step(ctl(0,0,0));
  let far = 0; const p0 = car.state().pose.position;
  for (let i = 0; i < 1200; i++) { const ph = Math.floor(i/90)%2; o.scene.step(ph===0 ? ctl(0,1,-1) : ctl(1,0,1)); const p = car.state().pose.position; far = Math.max(far, Math.hypot(p.x-p0.x,p.z-p0.z)); }
  console.log('wiggle displacement', far.toFixed(1));
  car.spawn(pose, 0); for (let i = 0; i < 30; i++) o.scene.step(ctl(0,0,0)); o.scene.reset!(); for (let i = 0; i < 60; i++) o.scene.step(ctl(0,0,0));
  const s = car.state(); console.log('reset ->', s.pose.position.x.toFixed(1), s.pose.position.z.toFixed(1), 'heading', s.heading.toFixed(2), 'in', corridor.contains(s.pose.position, 1));
  for (let i = 0; i < 120; i++) o.scene.step(ctl(1,0,0)); console.log('after throttle 2s speed', car.state().speed.toFixed(1));
  o.close();
})();
