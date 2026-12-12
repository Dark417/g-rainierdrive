// P4 acceptance (headless): 5-minute traffic stability on real Seattle roads, zero off-road NPCs,
// car-following prevents rear-end overlap, urban-only sidewalk pedestrians, and kinematic NPC collision blocking.
// Roadmap P4; Requirements F8.1-F8.5; Design Doc 4.8 & D7. Locked for implementers.
import { describe, expect, it } from 'vitest';
import { SIM_DT } from '../../../src/engine/core';
import { createPhysicsWorld } from '../../../src/engine/sim';
import { createTrafficColliders, createTrafficSystem } from '../../../src/engine/traffic';
import { createCar } from '../../../src/engine/vehicle';
import { TELEPORTS, carPhysics, cityWorld } from '../../../src/games/rainier-drive';

const HIGHWAY_TYPES = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link']);

describe('P4 NPC traffic and pedestrians (F8.1-F8.5, D7)', () => {
  it('runs 5 minutes (18,000 steps) in Seattle with bounded counts, every NPC inside the corridor, and no rear-end overlaps', () => {
    const { enu, graph, corridor } = cityWorld();
    const maxVehicles = 36;
    const maxPedestrians = 44;
    const traffic = createTrafficSystem(graph, { seed: 20261212, maxVehicles, maxPedestrians });

    const playerStart = corridor.nearestValidPose(enu.toLocal(TELEPORTS.spaceNeedle)).position;
    let maxSeenVehicles = 0;
    let maxSeenPeds = 0;
    let offCorridor = 0;
    let rearEndOverlaps = 0;

    // 5 minutes at 60 Hz = 18,000 ticks; player cruises gently around Space Needle / Downtown
    for (let tick = 0; tick < 18_000; tick++) {
      const playerPos = { x: playerStart.x, y: playerStart.y, z: playerStart.z + Math.sin(tick / 1200) * 180 };
      traffic.step(SIM_DT, playerPos, 0);

      if (tick % 60 === 0) {
        const cars = traffic.vehicles();
        const peds = traffic.pedestrians();
        if (cars.length > maxSeenVehicles) maxSeenVehicles = cars.length;
        if (peds.length > maxSeenPeds) maxSeenPeds = peds.length;
        expect(cars.length).toBeLessThanOrEqual(maxVehicles);
        expect(peds.length).toBeLessThanOrEqual(maxPedestrians);

        for (const c of cars) {
          if (!corridor.contains({ x: c.position.x, y: c.position.y + 0.8, z: c.position.z }, -0.5)) {
            offCorridor++;
          }
        }
        // Check same-edge same-direction spacing after initial warm-up
        if (tick >= 120) {
          for (let i = 0; i < cars.length; i++) {
            for (let j = i + 1; j < cars.length; j++) {
              const a = cars[i], b = cars[j];
              if (a.edgeId !== b.edgeId || a.dir !== b.dir || a.lane !== b.lane) continue;
              const d = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
              if (d < 4.8) rearEndOverlaps++;
            }
          }
        }
      }
    }

    expect(maxSeenVehicles).toBeGreaterThanOrEqual(8);
    expect(maxSeenPeds).toBeGreaterThanOrEqual(8);
    expect(offCorridor, 'NPC vehicles that left the road corridor').toBe(0);
    expect(rearEndOverlaps, 'NPC same-lane rear-end overlaps (< 4.8 m)').toBe(0);
  }, 60_000);

  it('spawns pedestrians on urban sidewalks only and never on highways (F8.3)', () => {
    const { enu, graph, corridor } = cityWorld();
    const traffic = createTrafficSystem(graph, { seed: 42, maxVehicles: 20, maxPedestrians: 40 });

    // Urban Downtown: pedestrians present, all on non-highway edges
    const downtown = corridor.nearestValidPose(enu.toLocal(TELEPORTS.pikePlace)).position;
    for (let i = 0; i < 120; i++) traffic.step(SIM_DT, downtown, 0);
    const urbanPeds = traffic.pedestrians();
    expect(urbanPeds.length).toBeGreaterThan(5);
    for (const p of urbanPeds) {
      const edge = graph.edges[p.edgeId];
      expect(HIGHWAY_TYPES.has(edge.highway), `pedestrian on highway edge ${edge.id} (${edge.highway})`).toBe(false);
    }

    // I-5 highway corridor: no pedestrian is ever placed on a motorway/trunk/link edge
    const i5 = corridor.nearestValidPose(enu.toLocal(TELEPORTS.i5)).position;
    for (let i = 0; i < 180; i++) traffic.step(SIM_DT, i5, Math.PI);
    for (const p of traffic.pedestrians()) {
      const edge = graph.edges[p.edgeId];
      expect(HIGHWAY_TYPES.has(edge.highway), `pedestrian on highway edge ${edge.id} (${edge.highway})`).toBe(false);
    }
  }, 60_000);

  it('blocks the player car when colliding with a nearby NPC kinematic collider (F8.5, D7)', async () => {
    const physics = await createPhysicsWorld();
    try {
      // Flat road slab
      physics.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 100, y: 0.5, z: 100 });
      const car = createCar(physics, carPhysics);
      const colliders = createTrafficColliders(physics, 4);

      // Place one stopped NPC car directly 18 m ahead of the player (-z = north)
      const npc = [{
        id: 1,
        edgeId: 0,
        dir: 1 as const,
        lane: 0,
        position: { x: 0, y: 0, z: -18 },
        heading: 0,
        speed: 0,
        color: 0xcc3333,
      }];
      car.spawn({ position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, 0);
      colliders.sync(npc, { x: 0, y: 1, z: 0 });
      physics.step();

      // Drive straight north at full throttle for 3 s toward the NPC at z = -18
      let minZ = 0;
      for (let i = 0; i < 180; i++) {
        colliders.sync(npc, car.state().pose.position);
        car.applyInput({ throttle: 1, brake: 0, steer: 0, handbrake: 0 });
        physics.step();
        car.postStep();
        minZ = Math.min(minZ, car.state().pose.position.z);
      }

      // Without the NPC collider the car reaches z < -45 m; blocked by the NPC it stops well before passing through z = -22 m
      expect(minZ, 'player car passed through NPC instead of being blocked').toBeGreaterThan(-22);
      expect(minZ, 'player car never moved forward to hit NPC').toBeLessThan(-10);
      colliders.dispose();
      car.dispose();
    } finally {
      physics.dispose();
    }
  });
});
