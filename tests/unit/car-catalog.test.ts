// P10-F5-T1: the user's final car list (2026-12-14, 9 cars), the pickup body, and saved selections of dropped cars.
import { describe, expect, it } from 'vitest';
import { createCarMesh } from '../../src/engine/render';
import { INVARIANTS, followRoute, runHeadless } from '../../src/engine/testkit';
import { checkVehicleSnapshot } from '../../src/engine/traffic/snapshot-check';
import { CAR_CATALOG, DEFAULT_CAR_ID, game, hexToColorInt, resolveCarSelection, roadWorld } from '../../src/games/rainier-drive';
import carsJson from '../../data/cars.json';

const FINAL: Record<string, string> = {
  'toyota-camry': 'sedan',
  'toyota-rav4': 'suv',
  'toyota-4runner': 'suv',
  'toyota-highlander': 'suv',
  'toyota-tacoma': 'pickup',
  'toyota-tundra': 'pickup',
  'subaru-ascent': 'suv',
  'tesla-model-y': 'suv',
  'tesla-cybertruck': 'pickup',
};

describe('car catalog (P10-F5-T1)', () => {
  it('is exactly the final 9 cars, each with brand, model, body, size and colours', () => {
    expect(Object.fromEntries(CAR_CATALOG.map((c) => [c.id, c.body]))).toEqual(FINAL);
    for (const c of CAR_CATALOG) {
      expect(c.id, c.id).toBe(`${c.brand} ${c.model}`.toLowerCase().replace(/ /g, '-'));
      const [w, h, l] = c.visualSize;
      expect(w > 1.7 && w < 2.1 && h > 1.4 && h < 2.05 && l > 4.5 && l < 6, `${c.id} size ${c.visualSize}`).toBe(true);
      expect(c.colors.length, c.id).toBeGreaterThanOrEqual(3);
      for (const hex of c.colors) expect(hex, c.id).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('no car has physics of its own', () => {
    const allowed = ['id', 'brand', 'model', 'body', 'visualSize', 'model3d', 'colors'].sort();
    for (const c of carsJson.cars) expect(Object.keys(c).sort(), c.id).toEqual(allowed);
  });

  it('a saved car that was dropped falls back to the default car', () => {
    for (const gone of ['tesla-model-3', 'subaru-outback', 'subaru-forester']) {
      expect(resolveCarSelection(gone).car.id, gone).toBe(DEFAULT_CAR_ID);
    }
  });

  it('a pickup is drawn with its cabin in front of an open bed that stays inside the car', () => {
    for (const c of CAR_CATALOG.filter((x) => x.body === 'pickup')) {
      const [w, h, l] = c.visualSize;
      const m = createCarMesh({ body: 'pickup', visualSize: c.visualSize, color: 0x112233, physicsHalfHeight: 0.75 });
      const parts = m.root.children[0].children as unknown as {
        position: { x: number; y: number; z: number };
        geometry: { parameters: { width: number; height: number; depth: number } };
      }[];
      const [, cabin] = parts;
      const cabinRear = cabin.position.z + cabin.geometry.parameters.depth / 2;
      expect(cabinRear, c.id).toBeLessThan(l * 0.2);
      const bed = m.root.getObjectByName('bed') as unknown as (typeof parts)[number];
      expect(bed, c.id).toBeTruthy();
      expect(bed.position.z - bed.geometry.parameters.depth / 2, c.id).toBeGreaterThanOrEqual(cabinRear - 1e-9);
      expect(bed.position.z + bed.geometry.parameters.depth / 2, c.id).toBeLessThan(l / 2);
      expect(bed.geometry.parameters.width, c.id).toBeLessThan(w);
      // the bed lies well below the roof
      expect(-0.75 + h - bed.position.y, c.id).toBeGreaterThan(0.5);
      m.dispose();
    }
  });

  it('a traffic snapshot with a pickup is accepted', () => {
    const car = {
      id: 1, edgeId: 0, dir: 1, lane: 0, position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 5, color: 0xffffff,
      modelId: 'toyota-tacoma', body: 'pickup', visualSize: [1.95, 1.87, 5.41], s: 0, cruise: 10, offset: 0, blockedSec: 0, plan: [],
    };
    expect(checkVehicleSnapshot({ rng: 1, nextId: 2, spawnCooldown: 0, cars: [car] }, 1)).toBeNull();
    expect(checkVehicleSnapshot({ rng: 1, nextId: 2, spawnCooldown: 0, cars: [{ ...car, body: 'tank' }] }, 1)).not.toBeNull();
  });

  it('every car drives 600 ticks of the P1 loop the same way, with no violation', async () => {
    const { enu } = roadWorld();
    const points = game.routes.loop.map((p) => enu.toLocal(p));
    const ends = new Set<string>();
    for (const c of CAR_CATALOG) {
      const corridor: typeof game.scenes.corridor = async (ctx) => {
        const scene = await game.scenes.corridor(ctx);
        scene.setVehicleAppearance!({ id: c.id, body: c.body as never, visualSize: c.visualSize, color: hexToColorInt(c.colors[0]) });
        return scene;
      };
      const r = await runHeadless({ game: { ...game, scenes: { corridor } }, scene: 'corridor', bot: followRoute(points), ticks: 600, seed: 1, invariants: INVARIANTS });
      expect(r.violations, c.id).toEqual([]);
      expect(r.distanceM, c.id).toBeGreaterThan(50);
      ends.add(String(r.distanceM));
    }
    expect(ends.size).toBe(1);
  }, 60_000);
});
