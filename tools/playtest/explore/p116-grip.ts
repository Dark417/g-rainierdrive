// Tyre grip used in free driving on flat ground: max over wheels and ticks of |(forward, side) impulse| / (load * dt).
import RAPIER from '@dimforge/rapier3d-compat';
import { createPhysicsWorld } from '../../../src/engine/sim';
import { createCar } from '../../../src/engine/vehicle';
import { carPhysics } from '../../../src/games/rainier-drive';
import { createRng } from '../../../src/engine/core';
let ctrl: any = null;
const orig = (RAPIER.World.prototype as any).createVehicleController;
(RAPIER.World.prototype as any).createVehicleController = function (b: any) { ctrl = orig.call(this, b); return ctrl; };
const DT = 1 / 60;
(async () => {
  const cases: [string, (t: number, s: any) => any, number, number][] = [];
  for (const v of [8, 12, 16, 20, 25, 30]) cases.push([`full lock from ${v} m/s, throttle`, () => ({ throttle: 1, brake: 0, steer: 1, handbrake: 0 }), v, 400]);
  for (const v of [12, 20]) cases.push([`full lock from ${v} m/s, coast`, () => ({ throttle: 0, brake: 0, steer: 1, handbrake: 0 }), v, 400]);
  cases.push(['lock to lock every 1 s at 20 m/s', (t) => ({ throttle: 1, brake: 0, steer: Math.floor(t / 60) % 2 ? 1 : -1, handbrake: 0 }), 20, 600]);
  cases.push(['brake from 30', () => ({ throttle: 0, brake: 1, steer: 0, handbrake: 0 }), 30, 300]);
  cases.push(['handbrake from 30', () => ({ throttle: 0, brake: 0, steer: 0, handbrake: 1 }), 30, 300]);
  cases.push(['handbrake + full lock from 20', () => ({ throttle: 0, brake: 0, steer: 1, handbrake: 1 }), 20, 300]);
  const rng = createRng(42); let inp: any = null;
  cases.push(['random inputs (seed 42)', (t) => { if (t % 30 === 0) inp = { throttle: rng(), brake: rng() < 0.1 ? 1 : 0, steer: rng() * 2 - 1, handbrake: 0 }; return inp; }, 0, 1200]);
  for (const [name, input, v0, ticks] of cases) {
    const w = await createPhysicsWorld(); w.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 2000, y: 0.5, z: 2000 }); w.step();
    const car = createCar(w, carPhysics); car.spawn({ position: { x: 0, y: 0.9, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, v0);
    let maxMu = 0, maxLat = 0, minUp = 1; let pv = car.state().velocity;
    for (let t = 0; t < ticks; t++) {
      car.applyInput(input(t, car.state())); w.step(); car.postStep();
      for (let k = 0; k < 4; k++) { const load = ctrl.wheelSuspensionForce(k); if (!ctrl.wheelIsInContact(k) || load < 500) continue; maxMu = Math.max(maxMu, Math.hypot(ctrl.wheelForwardImpulse(k), ctrl.wheelSideImpulse(k)) / (load * DT)); }
      const s = car.state(); const a = Math.hypot(s.velocity.x - pv.x, s.velocity.z - pv.z) / DT; pv = s.velocity; if (t > 5) maxLat = Math.max(maxLat, a); minUp = Math.min(minUp, s.upright);
    }
    const s = car.state();
    console.log(`${name.padEnd(36)} max grip used ${maxMu.toFixed(2)}  max horiz accel ${maxLat.toFixed(1)} m/s^2  end speed ${s.speed.toFixed(2)} heading ${s.heading.toFixed(3)} pos (${s.pose.position.x.toFixed(2)}, ${s.pose.position.z.toFixed(2)}) minUp ${minUp.toFixed(3)}`);
    w.dispose();
  }
})();
