import { createPhysicsWorld } from '../../../src/engine/sim';
import { game, ctl, yaw } from './common';
(async () => {
  for (const [frac, S] of [[0.5, 25], [0.25, 15], [0.5, 30]] as const) {
    const physics = await createPhysicsWorld(); const scene = await game.scenes.physics({ physics, view: null }); const car = scene.active;
    car.spawn({ position: { x: 0, y: 1, z: 0 }, rotation: yaw(0) }, S); console.log('--', frac, S);
    for (let t = 0; t < 900; t++) { const s = car.state(); scene.step(ctl(s.speed < S ? 1 : 0, s.speed > S + 1 ? 0.5 : 0, frac));
      if (t % 60 === 0) { const q = car.state(); console.log(t, 'pos', q.pose.position.x.toFixed(0), q.pose.position.z.toFixed(0), 'y', q.pose.position.y.toFixed(2), 'sp', q.speed.toFixed(1), 'h', q.heading.toFixed(2), 'ground', q.onGround, 'up', q.upright.toFixed(2)); } }
    physics.dispose();
  }
})();
