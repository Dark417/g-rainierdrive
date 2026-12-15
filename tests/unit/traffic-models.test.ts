// P10-F5-T2: NPC traffic is drawn from all 9 catalog cars, pickups keep clear of each other and show their bed.
import { describe, expect, it } from 'vitest';
import type { InstancedMesh } from 'three';
import { SIM_DT } from '../../src/engine/core';
import { createTrafficMesh } from '../../src/engine/render';
import { createVehicleTraffic, type NpcVehicle } from '../../src/engine/traffic';
import { CAR_CATALOG, cityWorld } from '../../src/games/rainier-drive';

const models = CAR_CATALOG.map((c) => ({ id: c.id, body: c.body as NpcVehicle['body'], visualSize: c.visualSize, colors: c.colors }));

describe('NPC car models (P10-F5-T2)', () => {
  it('all 9 models appear among 200 NPC cars, and no two cars in one lane overlap', () => {
    const { graph } = cityWorld();
    const seen = new Map<number, string>();
    let overlaps = 0;
    const traffic = createVehicleTraffic(graph, { seed: 10, maxVehicles: 60, models });
    // the player moves on every 10 s, so cars behind despawn and new ones appear
    for (let tick = 0; seen.size < 200; tick++) {
      expect(tick, 'fewer than 200 NPC cars in 10 minutes').toBeLessThan(36_000);
      const hop = Math.floor(tick / 600);
      traffic.step(SIM_DT, { x: 0, y: 40, z: hop * 250 }, 0);
      const cars = traffic.vehicles();
      for (const v of cars) seen.set(v.id, v.modelId);
      if (tick % 30) continue;
      for (let i = 0; i < cars.length; i++) {
        for (let j = i + 1; j < cars.length; j++) {
          const [a, b] = [cars[i], cars[j]];
          if (a.edgeId !== b.edgeId || a.dir !== b.dir || a.lane !== b.lane) continue;
          const d = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
          if (d < (a.visualSize[2] + b.visualSize[2]) / 2) overlaps++;
        }
      }
    }
    const count = new Map<string, number>();
    for (const id of seen.values()) count.set(id, (count.get(id) ?? 0) + 1);
    expect([...count.keys()].sort()).toEqual(CAR_CATALOG.map((c) => c.id).sort());
    expect(overlaps).toBe(0);
  }, 60_000);

  it('draws one bed per pickup, behind its cabin, and none for other cars', () => {
    const mesh = createTrafficMesh(44, 4);
    mesh.sync(CAR_CATALOG.map((c, i) => ({ position: { x: i * 4, y: 0, z: 0 }, heading: 0, color: 0xffffff, visualSize: c.visualSize, body: c.body as NpcVehicle['body'] })), []);
    const beds = mesh.object3d.getObjectByName('beds') as InstancedMesh;
    const pickups = CAR_CATALOG.map((c, i) => ({ c, i })).filter(({ c }) => c.body === 'pickup');
    expect(beds.count).toBe(pickups.length);
    pickups.forEach(({ c, i }, k) => {
      const m = beds.instanceMatrix.array.slice(k * 16, k * 16 + 16);
      expect(m[12]).toBeCloseTo(i * 4);
      expect(m[14], c.id).toBeGreaterThan(c.visualSize[2] * 0.11); // heading 0 = nose at -z, so the bed is at +z
    });
    mesh.sync([{ position: { x: 0, y: 0, z: 0 }, heading: 0, color: 0xffffff }], []);
    expect(beds.count).toBe(0);
    mesh.dispose();
  });
});
