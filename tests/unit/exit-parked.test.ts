// Review PR #26 round 10, finding 1: getting out (`E`) beside a parking strip. The scene must hand the parked cars to
// `exitSpot` too: with a parked car on the driver's side and the other side free, the person gets out on the right,
// never inside the parked car. Real data, headless.
import { afterEach, describe, expect, it } from 'vitest';
import type { ControlInput, Scene } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { createParkedCarFinder } from '../../src/engine/traffic';
import { DEFAULT_CAR_PHYSICS } from '../../src/engine/vehicle';
import { TELEPORTS, TRAFFIC_MODELS, cityWorld, game } from '../../src/games/rainier-drive';
import { SIDEWALK, createCurbed } from '../../src/games/rainier-drive/sidewalk';

const IDLE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
let physics: PhysicsWorld | null = null;
let scene: Scene;
afterEach(() => { if (physics) { scene.dispose(); physics.dispose(); } physics = null; });

describe('getting out beside a parked car (review PR26 round 10 finding 1)', () => {
  it('a parked car on the left, the right side free: the person gets out on the right', async () => {
    const { graph, enu } = cityWorld();
    const curbed = createCurbed(graph, enu);
    const finder = createParkedCarFinder(graph, { street: (e) => curbed(e) && !SIDEWALK.hard!(e), models: TRAFFIC_MODELS });
    // a taken place near the Space Needle; the player's car stands beside it on the road side, facing the other way,
    // so that the parked car is at the driver's door
    const v = finder.near(enu.toLocal(TELEPORTS.spaceNeedle), 400).sort((a, b) => a.id - b.id)[0];
    const heading = v.heading + Math.PI, beside = v.visualSize[0] / 2 + DEFAULT_CAR_PHYSICS.halfExtents.x + 0.3;
    // the player's left is the parked car's left: `beside` m to the player's right of the parked car
    const at = { x: v.position.x + Math.cos(heading) * beside, y: v.position.y + 0.6, z: v.position.z + Math.sin(heading) * beside };

    physics = await createPhysicsWorld();
    scene = await game.scenes.city({ physics, view: null });
    scene.active.spawn({ position: at, rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) } }, 0);
    scene.refresh!();
    for (let t = 0; t < 120; t++) scene.step(IDLE);
    const car = scene.car!.state(), c = car.pose.position;
    expect(Math.hypot(c.x - at.x, c.z - at.z), 'the car stands where it was put').toBeLessThan(0.3);

    expect(scene.getInOut!()).toBeNull();
    expect(scene.active).toBe(scene.person);
    const p = scene.person!.state().pose.position;
    const right = (p.x - c.x) * Math.cos(car.heading) + (p.z - c.z) * Math.sin(car.heading);
    // in the parked car's own frame: across and along
    const dx = p.x - v.position.x, dz = p.z - v.position.z;
    const across = Math.abs(dx * Math.cos(v.heading) + dz * Math.sin(v.heading)), along = Math.abs(dx * Math.sin(v.heading) - dz * Math.cos(v.heading));
    expect(across > v.visualSize[0] / 2 || along > v.visualSize[2] / 2, `the person is not in the parked car (across ${across.toFixed(2)} m, along ${along.toFixed(2)} m)`).toBe(true);
    expect(right, 'out on the right').toBeGreaterThan(1);
  }, 120_000);
});
