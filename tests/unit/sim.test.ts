import RAPIER from '@dimforge/rapier3d-compat';
import { afterEach, describe, expect, it } from 'vitest';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';

const worlds: PhysicsWorld[] = [];
async function make(): Promise<PhysicsWorld> {
  const w = await createPhysicsWorld();
  worlds.push(w);
  w.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 50, y: 0.5, z: 50 });
  return w;
}
afterEach(() => { worlds.splice(0).forEach((w) => w.dispose()); });

function dropBox(w: PhysicsWorld): RAPIER.RigidBody {
  const world = w.raw as RAPIER.World;
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 10, 0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5), body);
  return body;
}

describe('engine/sim', () => {
  it('a box dropped from 10 m rests on the ground', async () => {
    const w = await make();
    const body = dropBox(w);
    for (let i = 0; i < 300; i++) w.step();
    expect(body.translation().y).toBeCloseTo(0.5, 1);
    expect(Math.abs(body.linvel().y)).toBeLessThan(0.05);
  });

  it('raycastDown returns the hit point and normal, and misses after remove', async () => {
    const w = await createPhysicsWorld();
    worlds.push(w);
    const h = w.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 50, y: 0.5, z: 50 });
    w.step(); // queries see added/removed colliders after the next step
    const hit = w.raycastDown({ x: 3, y: 5, z: -2 }, 20);
    expect(hit).not.toBeNull();
    expect(hit!.point.x).toBeCloseTo(3);
    expect(hit!.point.y).toBeCloseTo(0);
    expect(hit!.point.z).toBeCloseTo(-2);
    expect(hit!.normal.y).toBeCloseTo(1);
    expect(w.raycastDown({ x: 3, y: 5, z: -2 }, 2)).toBeNull();
    w.remove(h);
    w.step();
    expect(w.raycastDown({ x: 3, y: 5, z: -2 }, 20)).toBeNull();
  });

  it('two fresh worlds give identical results step by step', async () => {
    const a = await make();
    const b = await make();
    const ba = dropBox(a);
    const bb = dropBox(b);
    for (let i = 0; i < 200; i++) {
      a.step();
      b.step();
      expect(ba.translation()).toEqual(bb.translation());
      expect(ba.linvel()).toEqual(bb.linvel());
    }
  });
});
