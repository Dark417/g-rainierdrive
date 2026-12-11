import { createPhysicsWorld } from '../../../src/engine/sim';
import { game, ctl, yaw } from './common';
(async () => {
  for (const S of [10, 20, 30]) for (const st of [0.1, 0.25, 0.5, 1]) {
    const physics = await createPhysicsWorld(); const scene = await game.scenes.physics({ physics, view: null }); const car = scene.active;
    car.spawn({ position: { x: 0, y: 1, z: 0 }, rotation: yaw(0) }, S); let prev = 0, cum = 0, maxSlide = 0, maxYawRate = 0;
    for (let t = 0; t < 300; t++) { scene.step(ctl(0, 0, st, 1)); const q = car.state(); let d = q.heading - prev; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; if (t > 0) cum += d; prev = q.heading; maxYawRate = Math.max(maxYawRate, Math.abs(d) * 60);
      const v = q.velocity; const sp = Math.hypot(v.x, v.z); if (sp > 3) { const vh = Math.atan2(v.x, -v.z); let sa = vh - q.heading; while (sa > Math.PI) sa -= 2 * Math.PI; while (sa < -Math.PI) sa += 2 * Math.PI; maxSlide = Math.max(maxSlide, Math.abs(sa)); } }
    console.log(`handbrake S${S} steer ${st}: total yaw ${(cum * 57.3).toFixed(0)} deg, peak yaw rate ${maxYawRate.toFixed(1)} rad/s, max slip angle ${(maxSlide * 57.3).toFixed(0)} deg, end speed ${car.state().speed.toFixed(1)}`);
    physics.dispose();
  }
})();
