// Steady circles at held speed in the physics arena: R = v / yaw rate (from tick 120 to 180), vs kinematic L/tan(delta).
import { createPhysicsWorld } from '../../../src/engine/sim';
import { game, ctl, yaw } from './common';
const L = 2.8, MAXS = 0.55, TOP = 30, SAT = 0.05;
(async () => {
  for (const frac of [1, 0.5, 0.25]) for (const S of [5, 10, 15, 20, 25, 30]) {
    const physics = await createPhysicsWorld(); const scene = await game.scenes.physics({ physics, view: null }); const car = scene.active;
    car.spawn({ position: { x: 0, y: 1, z: 0 }, rotation: yaw(0) }, S);
    let h0 = 0, h1 = 0, vs = 0, wall = false, minUp = 1;
    for (let t = 0; t <= 180; t++) { const s = car.state(); scene.step(ctl(s.speed < S ? 1 : 0, s.speed > S + 0.5 ? 0.5 : 0, frac)); const q = car.state(); minUp = Math.min(minUp, q.upright);
      if (t === 120) h0 = q.heading; if (t === 180) { h1 = q.heading; } if (t > 120) vs += q.speed / 60; if (Math.abs(q.pose.position.x) > 235 || Math.abs(q.pose.position.z) > 235) wall = true; }
    let dh = h1 - h0; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; const w = Math.abs(dh) / 1; const v = vs; const R = v / w;
    const steer = MAXS * frac * (1 - (1 - SAT) * Math.min(1, S / TOP)); const Rk = L / Math.tan(steer);
    console.log(`lock${frac} S${S}: v ${v.toFixed(1)} yaw ${w.toFixed(2)} rad/s R ${R.toFixed(1)} m vs kinematic ${Rk.toFixed(1)} m (ratio ${(R / Rk).toFixed(2)}), a_lat ${(v * w).toFixed(1)} m/s2 ${wall ? 'WALL' : ''} minUp ${minUp.toFixed(2)}`);
    physics.dispose();
  }
})();
