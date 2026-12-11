import RAPIER from '@dimforge/rapier3d-compat';
import { open, yaw, ctl } from './common';
(async () => {
  const o = await open(); const car = o.scene.active; const raw = o.physics.raw as RAPIER.World;
  const b = raw.bodies.getAll().find(b => b.isDynamic())!;
  const P = { x: 4399.745816205548, z: 11026.531616173328 };
  const NOCCD = !!process.env.NOCCD;
  if (NOCCD) b.enableCcd(false);
  const info = (n: string) => console.log(n, JSON.stringify(b.translation()), JSON.stringify(b.linvel()), 'mass', b.mass(), 'en', b.isEnabled(), 'sleep', b.isSleeping(), 'moving', b.isMoving(), 'invmass', (b as any).invMass?.(), 'com', JSON.stringify(b.worldCom?.()), 'inertia', JSON.stringify((b as any).principalInertia?.()));
  info('start');
  car.spawn({ position: { x: P.x, y: 1, z: P.z }, rotation: yaw(0.83) }, 0);
  for (let t = 0; t < 3; t++) { o.scene.step(ctl(0, 0, 0)); info('t' + t); }
  o.close();
})();
