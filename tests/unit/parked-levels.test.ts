// Review PR26 finding 1: parked cars on two road levels. Where a viaduct crosses a parking street, the cars on the
// deck can be nearer in plan than a car on the player's street; that car must still be drawn and solid, so the
// player's car at 15 m/s stops at it instead of driving through. Cars on the other level are drawn after it and get no box.
import { describe, expect, it } from 'vitest';
import { createPhysicsWorld, type Vec3 } from '../../src/engine/sim';
import { PARKED_ID0, createTrafficColliders, drawOrder, onLevel, type NpcVehicle } from '../../src/engine/traffic';
import { createCar } from '../../src/engine/vehicle';
import { carPhysics } from '../../src/games/rainier-drive';

const parked = (i: number, position: Vec3): NpcVehicle => ({
  id: PARKED_ID0 + i, edgeId: 0, dir: 1, lane: -1, position, heading: 0, speed: 0,
  color: 0x777777, modelId: 'generic', body: 'sedan', visualSize: [1.85, 1.45, 4.5],
});
// 16 cars on a deck 8 m up, either side of the player's line round where it meets the street car (12 m ahead): in plan
// each is nearer to the player than the street car until the hit, so by plan distance alone they take all 12 boxes
const deck = Array.from({ length: 16 }, (_, i) => parked(i + 1, { x: [-2.6, -1.6, 1.6, 2.6][i % 4], y: 8, z: -10.5 + Math.floor(i / 4) }));
const street = parked(0, { x: 0, y: 0, z: -12 });
const all = [...deck, street];

/** Drives the player's car north at 15 m/s with the pool fed by `pick`; whether it went through the street car, and whether it met it. */
async function drive(pick: (cars: readonly NpcVehicle[], p: Vec3) => NpcVehicle[]) {
  const physics = await createPhysicsWorld();
  try {
    physics.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 100, y: 0.5, z: 100 });
    const car = createCar(physics, carPhysics);
    const pool = createTrafficColliders(physics, 12);
    car.spawn({ position: { x: 0, y: 0.6, z: 10 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, 15);
    let hit = false, through = false;
    for (let t = 0; t < 180; t++) {
      const s = car.state();
      pool.sync(pick(all, s.pose.position), s.pose.position);
      car.applyInput({ throttle: 1, brake: 0, steer: 0, handbrake: 0 });
      physics.step();
      car.postStep();
      const after = car.state();
      if (s.speed - after.speed > 4) hit = true;
      if (after.pose.position.z < street.position.z - 2.25) { through = true; break; }
    }
    pool.dispose();
    car.dispose();
    return { hit, through };
  } finally {
    physics.dispose();
  }
}

describe('parked cars on two road levels (review PR26 finding 1)', () => {
  it('the car on the player\'s street is drawn first and is the only one with a box', () => {
    const p = { x: 0, y: 0.6, z: 0 };
    expect(drawOrder(all, p)[0].id).toBe(street.id);
    expect(onLevel(all, p).map((v) => v.id)).toEqual([street.id]);
    expect(onLevel(all, { x: 0, y: 8.6, z: 0 })).toHaveLength(16);
  });

  it('with 16 nearer cars on a deck above, the player stops at the street car; picked by plan distance alone it drives through', async () => {
    expect(await drive(onLevel)).toEqual({ hit: true, through: false });
    expect((await drive((cars) => [...cars])).through).toBe(true); // the failure the review found: the deck takes all 12 boxes
  }, 60_000);
});
