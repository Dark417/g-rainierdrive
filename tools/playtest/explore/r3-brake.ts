import { createPhysicsWorld } from '../../../src/engine/sim';
import { game, ctl, yaw } from './common';
(async () => {
  async function run(name: string, S: number, ticks: number, f: (t: number) => any, h = Math.PI / 2) {
    const physics = await createPhysicsWorld(); const scene = await game.scenes.physics({ physics, view: null }); const car = scene.active;
    car.spawn({ position: { x: -200, y: 1, z: 0 }, rotation: yaw(h) }, S); const p0 = { ...car.state().pose.position };
    let tStop = -1, dist = 0, last = p0, maxSlipAng = 0, minUp = 1, amax = 0, vprev = S, hdg0 = car.state().heading, maxYawDev = 0;
    for (let t = 0; t < ticks; t++) { scene.step(f(t)); const q = car.state(); dist = Math.hypot(q.pose.position.x - p0.x, q.pose.position.z - p0.z); minUp = Math.min(minUp, q.upright);
      amax = Math.max(amax, (vprev - q.speed) * 60); vprev = q.speed; let dh = q.heading - hdg0; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; maxYawDev = Math.max(maxYawDev, Math.abs(dh));
      if (tStop < 0 && q.speed < 0.3) { tStop = t; } if (Math.abs(q.pose.position.x) > 235 || Math.abs(q.pose.position.z) > 235) break; }
    const q = car.state(); console.log(`${name} @${S}: stop ${tStop >= 0 ? (tStop / 60).toFixed(2) + ' s' : 'no'}, dist ${dist.toFixed(1)} m, peak decel ${amax.toFixed(1)} m/s2, max heading change ${maxYawDev.toFixed(2)} rad, minUp ${minUp.toFixed(2)}, final speed ${q.speed.toFixed(1)}`);
    physics.dispose();
  }
  for (const S of [15, 30]) { await run('brake straight', S, 600, () => ctl(0, 1, 0)); await run('brake + steer 0.3', S, 600, () => ctl(0, 1, 0.3)); await run('handbrake straight', S, 600, () => ctl(0, 0, 0, 1)); await run('handbrake + steer .5', S, 600, () => ctl(0, 0, 0.5, 1)); await run('handbrake+steer full+throttle', S, 600, () => ctl(1, 0, 1, 1)); await run('coast', S, 1500, () => ctl(0, 0, 0)); }
  await run('standing start full lock R', 0, 600, () => ctl(1, 0, 1)); await run('standing start full lock L', 0, 600, () => ctl(1, 0, -1)); await run('standing start straight (0-30)', 0, 900, () => ctl(1, 0, 0));
  for (const S of [10, 20, 30]) for (const T of [0.5, 1, 2]) await run(`slalom T${T}`, S, 600, (t) => ctl(S < 30 ? 1 : 0.5, 0, Math.floor(t / (T * 30)) % 2 ? 1 : -1));
})();
