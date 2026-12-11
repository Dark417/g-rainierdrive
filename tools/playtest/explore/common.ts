import { createPhysicsWorld } from '../../../src/engine/sim';
import { game, roadWorld } from '../../../src/games/rainier-drive';
import { createRng, type ControlInput } from '../../../src/engine/core';
export { game, roadWorld, createRng };
export const ctl = (throttle: number, brake: number, steer: number, handbrake = 0): ControlInput => ({ throttle, brake, steer, handbrake });
export const yaw = (h: number) => ({ x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(-h / 2) });
export async function open() {
  const physics = await createPhysicsWorld();
  const scene = await game.scenes.corridor({ physics, view: null });
  return { physics, scene, close() { scene.dispose(); physics.dispose(); } };
}
