// Tasks P4-1: unit tests for NPC vehicles (spawning, cap, lane following, turns, car-following deceleration, despawning).
import { describe, expect, it } from 'vitest';
import { SIM_DT } from '../../src/engine/core';
import { createTrafficSystem } from '../../src/engine/traffic';
import { TELEPORTS, cityWorld } from '../../src/games/rainier-drive';

describe('engine/traffic NPC vehicles (P4-1, F8.1, F8.2, F8.4)', () => {
  it('spawns bounded NPCs near Space Needle, keeps every NPC inside the corridor, and prevents rear-end overlap', () => {
    const { enu, graph, corridor } = cityWorld();
    const maxVehicles = 30;
    const traffic = createTrafficSystem(graph, { seed: 1234, maxVehicles });
    const start = corridor.nearestValidPose(enu.toLocal(TELEPORTS.spaceNeedle)).position;

    let maxSeen = 0;
    let movedCount = 0;
    const firstPos = new Map<number, { x: number; z: number }>();

    for (let tick = 0; tick < 1800; tick++) {
      traffic.step(SIM_DT, start, 0);
      if (tick % 30 === 0) {
        const cars = traffic.vehicles();
        if (cars.length > maxSeen) maxSeen = cars.length;
        expect(cars.length).toBeLessThanOrEqual(maxVehicles);
        for (const c of cars) {
          expect(
            corridor.contains({ x: c.position.x, y: c.position.y + 0.8, z: c.position.z }, -0.5),
            `NPC ${c.id} left corridor at (${c.position.x.toFixed(1)}, ${c.position.y.toFixed(1)}, ${c.position.z.toFixed(1)})`,
          ).toBe(true);
          const prev = firstPos.get(c.id);
          if (!prev) firstPos.set(c.id, { x: c.position.x, z: c.position.z });
          else if (Math.hypot(c.position.x - prev.x, c.position.z - prev.z) > 10) movedCount++;
        }
        // Same-edge same-lane spacing never overlaps
        for (let i = 0; i < cars.length; i++) {
          for (let j = i + 1; j < cars.length; j++) {
            const a = cars[i], b = cars[j];
            if (a.edgeId !== b.edgeId || a.dir !== b.dir || a.lane !== b.lane) continue;
            expect(Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z)).toBeGreaterThanOrEqual(4.8);
          }
        }
      }
    }

    expect(maxSeen).toBeGreaterThanOrEqual(10);
    expect(movedCount).toBeGreaterThan(5);

    // Despawns old vehicles when player jumps 20 km south to SeaTac and spawns fresh ones there
    const seatac = corridor.nearestValidPose(enu.toLocal(TELEPORTS.seatac)).position;
    for (let i = 0; i < 60; i++) traffic.step(SIM_DT, seatac, 0);
    for (const c of traffic.vehicles()) {
      expect(Math.hypot(c.position.x - seatac.x, c.position.z - seatac.z)).toBeLessThanOrEqual(390);
    }
  }, 60_000);

  it('spawns pedestrians on urban sidewalks only and never on highways (P4-3, F8.3)', () => {
    const { enu, graph, corridor } = cityWorld();
    const highwayTypes = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link']);
    const traffic = createTrafficSystem(graph, { seed: 77, maxVehicles: 16, maxPedestrians: 36 });

    const downtown = corridor.nearestValidPose(enu.toLocal(TELEPORTS.pikePlace)).position;
    for (let i = 0; i < 120; i++) traffic.step(SIM_DT, downtown, 0);
    const peds = traffic.pedestrians();
    expect(peds.length).toBeGreaterThan(5);
    expect(peds.length).toBeLessThanOrEqual(36);
    for (const p of peds) {
      expect(highwayTypes.has(graph.edges[p.edgeId].highway)).toBe(false);
    }
  }, 60_000);
});

describe('engine/traffic car models (P5-3)', () => {
  const models = [
    { id: 'a', body: 'sedan' as const, visualSize: [1.8, 1.45, 4.7] as [number, number, number], colors: ['#ff0000', 0x00ff00] },
    { id: 'b', body: 'suv' as const, visualSize: [1.85, 1.7, 4.6] as [number, number, number], colors: ['#0000ff'] },
    { id: 'c', body: 'wagon' as const, visualSize: [1.9, 1.5, 4.9] as [number, number, number], colors: ['#ffffff'] },
  ];
  it('draws NPCs from the given models and palettes, deterministically', () => {
    const { graph } = cityWorld();
    const run = () => {
      const t = createTrafficSystem(graph, { seed: 5, maxVehicles: 30, models });
      for (let i = 0; i < 600; i++) t.step(SIM_DT, { x: 0, y: 40, z: 0 }, 0);
      return t.vehicles().map((v) => `${v.modelId}:${v.color}`);
    };
    const a = run();
    expect(a.length).toBeGreaterThan(5);
    expect(new Set(a.map((s) => s.split(':')[0])).size).toBeGreaterThanOrEqual(2);
    for (const s of a) {
      const [id, c] = s.split(':');
      const m = models.find((x) => x.id === id)!;
      expect(m.colors.map((x) => (typeof x === 'string' ? parseInt(x.slice(1), 16) : x))).toContain(Number(c));
    }
    expect(run()).toEqual(a);
  }, 60_000);
});
