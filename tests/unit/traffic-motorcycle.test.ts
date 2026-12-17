// P10-F11-T2: about 1 in 20 NPC vehicles is a motorcycle with a rider, with a shape and a collision box of its own.
import { describe, expect, it } from 'vitest';
import type { InstancedMesh } from 'three';
import { SIM_DT } from '../../src/engine/core';
import { createTrafficMesh } from '../../src/engine/render';
import { createPhysicsWorld } from '../../src/engine/sim';
import { createTrafficColliders, createVehicleTraffic, type NpcVehicle } from '../../src/engine/traffic';
import { checkVehicleSnapshot } from '../../src/engine/traffic/snapshot-check';
import { createCar } from '../../src/engine/vehicle';
import { CAR_CATALOG, MOTORCYCLES, TRAFFIC_MODELS, carPhysics, cityWorld } from '../../src/games/rainier-drive';

const BIKE = MOTORCYCLES[0];
const npc = (id: number, body: NpcVehicle['body'], x: number, z: number): NpcVehicle => ({
  id, edgeId: 0, dir: 1, lane: 0, position: { x, y: 0, z }, heading: 0, speed: 0, color: 0xcc3333, modelId: body, body,
  visualSize: body === 'motorcycle' ? BIKE.visualSize : [1.85, 1.45, 4.5],
});

describe('motorcycles in NPC traffic (P10-F11-T2)', () => {
  it('3 to 8 % of the vehicles are motorcycles, every car model still appears, and a snapshot with them is accepted', () => {
    const { graph } = cityWorld();
    const seen = new Map<number, string>();
    let withBike = false;
    const traffic = createVehicleTraffic(graph, { seed: 10, maxVehicles: 60, models: TRAFFIC_MODELS });
    for (let tick = 0; seen.size < 1500; tick += 1) {
      expect(tick).toBeLessThan(60_000);
      traffic.step(SIM_DT, { x: 0, y: 40, z: (Math.floor(tick / 60) % 10) * 400 - 1600 }, 0); // moves on every second, so new ones keep coming
      for (const v of traffic.vehicles()) seen.set(v.id, v.modelId);
      if (tick % 60 === 0 && traffic.vehicles().some((v) => v.body === 'motorcycle')) {
        withBike = true;
        expect(checkVehicleSnapshot(JSON.parse(JSON.stringify(traffic.snapshot!())), graph.edges.length)).toBeNull();
      }
      if (tick % 300 === 299) traffic.reset();
    }
    const count = new Map<string, number>();
    for (const id of seen.values()) count.set(id, (count.get(id) ?? 0) + 1);
    const share = count.get(BIKE.id)! / seen.size;
    expect(share).toBeGreaterThan(0.03);
    expect(share).toBeLessThan(0.08);
    for (const c of CAR_CATALOG) expect(count.get(c.id), c.id).toBeGreaterThan(50);
    expect(withBike).toBe(true);
  }, 120_000);

  it('models without a weight are picked as before: the same cars at the same places', () => {
    const { graph } = cityWorld();
    const cars = CAR_CATALOG.map((c) => ({ id: c.id, body: c.body as NpcVehicle['body'], visualSize: c.visualSize, colors: c.colors }));
    const run = (models: typeof TRAFFIC_MODELS) => {
      const t = createVehicleTraffic(graph, { seed: 3, models });
      for (let i = 0; i < 300; i++) t.step(SIM_DT, { x: 0, y: 40, z: 0 }, 0);
      return t.vehicles().map((v) => [v.id, v.edgeId, v.position.x, v.position.z]);
    };
    expect(run(TRAFFIC_MODELS)).toEqual(run(cars)); // which model it is changes nothing in how the traffic moves
  }, 60_000);

  it('is drawn with its rider on two wheels in line, in its colour, and no car body under it', () => {
    const mesh = createTrafficMesh(8, 4);
    mesh.sync([npc(1, 'sedan', 0, 0), npc(2, 'motorcycle', 5, 1), npc(3, 'pickup', 9, 0)], []);
    const get = (n: string) => mesh.object3d.getObjectByName(n) as InstancedMesh;
    expect([get('motorcycles').count, get('riders').count, get('beds').count]).toEqual([1, 1, 1]);
    expect([...get('motorcycles').instanceMatrix.array.slice(12, 15)]).toEqual([5, 0, 1]);
    const bodies = mesh.object3d.children[0] as InstancedMesh;
    expect(bodies.instanceMatrix.array[16]).toBe(0); // the second one has no car body
    expect(bodies.instanceMatrix.array[0]).toBeGreaterThan(0);
    for (const name of ['motorcycles', 'riders']) {
      const g = get(name).geometry;
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!, [w, h, l] = BIKE.visualSize;
      expect(max.x - min.x).toBeLessThanOrEqual(w + 1e-6);
      expect(max.y).toBeLessThanOrEqual(h + 0.05);
      expect(max.z - min.z).toBeLessThanOrEqual(l + 0.01);
    }
    expect(get('riders').geometry.boundingBox!.min.y).toBeCloseTo(0, 1); // the tyres stand on the road
    mesh.sync([npc(1, 'sedan', 0, 0)], []);
    expect(get('motorcycles').count).toBe(0);
    mesh.dispose();
  });

  it('a car passes a motorcycle at 1.6 m, where it would hit a car, and is stopped by one in its way', async () => {
    const drive = async (body: NpcVehicle['body'], x: number): Promise<number> => {
      const physics = await createPhysicsWorld();
      physics.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 100, y: 0.5, z: 100 });
      const car = createCar(physics, carPhysics), pool = createTrafficColliders(physics, 2);
      car.spawn({ position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, 5);
      // the slot holds the other kind first, so its box has to change its size
      pool.sync([npc(9, body === 'motorcycle' ? 'sedan' : 'motorcycle', 40, 0)], { x: 0, y: 1, z: 0 });
      for (let i = 0; i < 150; i++) {
        pool.sync([npc(1, body, x, -15)], car.state().pose.position);
        car.applyInput({ throttle: 1, brake: 0, steer: 0, handbrake: 0 });
        physics.step();
        car.postStep();
      }
      const z = car.state().pose.position.z, dx = Math.abs(car.state().pose.position.x);
      physics.dispose();
      return z < -22 && dx < 0.02 ? 1 : z > -15 ? -1 : 0; // 1 = passed untouched, -1 = stopped before it
    };
    expect(await drive('motorcycle', 1.6)).toBe(1);
    expect(await drive('sedan', 1.6)).not.toBe(1);
    expect(await drive('motorcycle', 0)).toBe(-1);
    expect(await drive('sedan', 0)).toBe(-1);
  });

  // Review PR #18, findings 2 and 3.
  it('keeps the box of a motorcycle one scrapes along, and gives the same id another size when its body changes', async () => {
    const physics = await createPhysicsWorld(), pool = createTrafficColliders(physics, 2);
    const solidAt = (v: NpcVehicle, player: { x: number; y: number; z: number }, x: number, z = 0): boolean => {
      pool.sync([v], player);
      physics.step();
      return physics.raycastDown({ x, y: 10, z }, 20) !== null;
    };
    const bike = npc(1, 'motorcycle', 0, 0), sedan = npc(1, 'sedan', 0, 0);
    for (const x of [1.35, 0.8, 0.5]) expect(solidAt(bike, { x, y: 1, z: 0 }, 0), `the player ${x} m beside it`).toBe(true);
    expect(solidAt(sedan, { x: 1.2, y: 1, z: 0 }, 0), 'a motorcycle beside a car').toBe(true);
    expect(solidAt(bike, { x: 0.2, y: 1, z: 0.3 }, 0), 'the player in its middle').toBe(false);
    expect(solidAt({ ...sedan, heading: Math.PI / 2 }, { x: 1.5, y: 1, z: 0 }, 0), 'in the middle of a car that stands across').toBe(false);
    // a restored snapshot: the same id, another body
    const far = { x: 20, y: 1, z: 0 };
    expect(solidAt(sedan, far, 0.7)).toBe(true);
    expect(solidAt(bike, far, 0.7)).toBe(false);
    expect(solidAt(bike, far, 0.2)).toBe(true);
    expect(solidAt(sedan, far, 0.7)).toBe(true);
    physics.dispose();
  });
});
