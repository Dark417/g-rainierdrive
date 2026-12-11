import { open, game, roadWorld, ctl } from './common';
const { corridor, enu } = roadWorld();
(async () => {
  const o = await open(); const car = o.scene.active;
  car.spawn(corridor.nearestValidPose({ x: 0, y: 0, z: 0 }), 0); const p0 = car.state().pose.position;
  for (let i = 0; i < 60 * 60 * 10; i++) o.scene.step(ctl(0, 0, 0)); const p1 = car.state().pose.position;
  console.log('10 min idle drift', Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(4), 'y', p1.y.toFixed(3));
  const tp: any = (game as any).teleports ?? {};
  for (const [name, ll] of Object.entries<any>(tp)) { const l = enu.toLocal(ll.lat !== undefined ? ll : ll); const vp = corridor.nearestValidPose(l);
    car.spawn(vp, 0); const q0 = car.state().pose.position; for (let i = 0; i < 180; i++) o.scene.step(ctl(1, 0, 0)); const s = car.state();
    console.log('teleport', name, 'moved', Math.hypot(s.pose.position.x - q0.x, s.pose.position.z - q0.z).toFixed(1), 'speed', s.speed.toFixed(1), 'y', s.pose.position.y.toFixed(2), 'in', corridor.contains(s.pose.position)); }
  o.close();
})();
