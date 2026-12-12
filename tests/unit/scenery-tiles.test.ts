// Tasks P2-8: pure quadtree tile selection and terrarium height conversion tests.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { PRELOAD_LOOKAHEAD_S, preloadFocus, selectQuadtreeTiles, terrariumHeight, tileLocalBounds, type GeoBbox } from '../../src/engine/scenery';
import { FINE_ZONES } from '../../src/games/rainier-drive';

const areas = JSON.parse(readFileSync(resolve(__dirname, '../../data/scenery-areas.json'), 'utf8')) as {
  origin: [number, number];
  near: GeoBbox;
  fine: Record<string, GeoBbox>;
};
const enu = createEnu({ lat: areas.origin[0], lon: areas.origin[1] });

describe('open-data scenery tile quadtree (P2-8)', () => {
  it('decodes terrarium RGB values to exact elevation in metres', () => {
    // Sea level = 0 m -> 32768 = 128 * 256 + 0 + 0
    expect(terrariumHeight(128, 0, 0)).toBe(0);
    // 100.5 m -> 32868.5 = 128 * 256 + 100 + 128 / 256
    expect(terrariumHeight(128, 100, 128)).toBeCloseTo(100.5, 6);
    // Rainier summit ~4392 m -> 37160 = 145 * 256 + 40
    expect(terrariumHeight(145, 40, 0)).toBe(4392);
    // Below sea level (-10 m) -> 32758 = 127 * 256 + 246
    expect(terrariumHeight(127, 246, 0)).toBe(-10);
  });

  it('selects non-overlapping tiles covering 4 km around the camera with higher zoom closer in', () => {
    const cam = { x: 0, z: 0 };
    const tiles = selectQuadtreeTiles(cam, enu, {
      nearBbox: areas.near,
      fineBboxes: Object.values(areas.fine),
      detail: 'medium',
    });
    expect(tiles.length).toBeGreaterThan(20);

    // Non-overlapping: no two tiles share an ancestor/descendant relationship
    const keySet = new Set(tiles.map((t) => `${t.z}/${t.x}/${t.y}`));
    expect(keySet.size).toBe(tiles.length);
    for (const t of tiles) {
      let z = t.z - 1, x = t.x >> 1, y = t.y >> 1;
      while (z >= 11) {
        expect(keySet.has(`${z}/${x}/${y}`), `tile ${t.z}/${t.x}/${t.y} overlaps ancestor ${z}/${x}/${y}`).toBe(false);
        z--; x >>= 1; y >>= 1;
      }
    }

    // Complete coverage within 4 km around the Space Needle (inside near)
    for (let x = -1500; x <= 3500; x += 400) {
      for (let z = -1500; z <= 3500; z += 400) {
        const covered = tiles.some((t) => {
          const b = tileLocalBounds(t, enu);
          return x >= b.minX - 1 && x <= b.maxX + 1 && z >= b.minZ - 1 && z <= b.maxZ + 1;
        });
        expect(covered, `uncovered point (${x}, ${z})`).toBe(true);
      }
    }

    // Higher zoom near camera than far away
    const nearMaxZ = Math.max(...tiles.filter((t) => t.dist < 400).map((t) => t.z));
    const farMinZ = Math.min(...tiles.filter((t) => t.dist > 10_000).map((t) => t.z));
    expect(nearMaxZ).toBe(16);
    expect(farMinZ).toBeLessThan(nearMaxZ);

    // Coarse halves distances (fewer tiles), fine adds z17 inside fine boxes
    const coarse = selectQuadtreeTiles(cam, enu, { nearBbox: areas.near, fineBboxes: Object.values(areas.fine), detail: 'coarse' });
    const fine = selectQuadtreeTiles(cam, enu, { nearBbox: areas.near, fineBboxes: Object.values(areas.fine), detail: 'fine' });
    expect(coarse.length).toBeLessThan(tiles.length);
    expect(fine.some((t) => t.z === 17)).toBe(true);
  });

  it('shifts preload focus ahead of travel by speed * 4 s and uses 3 game-layer fine zones (P2-13)', () => {
    expect(PRELOAD_LOOKAHEAD_S).toBe(4);
    const cam = { x: 100, y: 20, z: 200 };
    // Stationary -> unchanged
    expect(preloadFocus(cam, 0, 0)).toEqual(cam);
    // North (heading = 0 -> -z) at 30 m/s -> 120 m north
    const north = preloadFocus(cam, 0, 30);
    expect(north.x).toBeCloseTo(100, 6);
    expect(north.z).toBeCloseTo(80, 6);
    expect(north.y).toBe(20);
    // East (heading = pi/2 -> +x) at 25 m/s -> 100 m east
    const east = preloadFocus(cam, Math.PI / 2, 25);
    expect(east.x).toBeCloseTo(200, 6);
    expect(east.z).toBeCloseTo(200, 6);
    // Game layer supplies 3 fine-detail zones matching scenery-areas.json
    expect(FINE_ZONES).toHaveLength(3);
    const fineWithGameZones = selectQuadtreeTiles({ x: 0, z: 0 }, enu, { nearBbox: areas.near, fineBboxes: FINE_ZONES, detail: 'fine' });
    expect(fineWithGameZones.some((t) => t.z === 17)).toBe(true);
  });

  it('FB1 regression: z17 tiles outside fine zones do not claim fine imagery, and missing cache tiles return 204 not 404', async () => {
    const { hasFineImagery } = await import('../../src/engine/scenery');
    const { sceneryCachePlugin } = await import('../../tools/dev/scenery-plugin');
    // A z16 tile overlapping the edge of a fine zone has z17 children outside the fine zone
    const seaTacFocus = enu.toLocal({ lat: 47.438, lon: -122.313 });
    const leaves = selectQuadtreeTiles(seaTacFocus, enu, { nearBbox: areas.near, fineBboxes: FINE_ZONES, detail: 'fine' });
    const z17 = leaves.filter((t) => t.z === 17);
    expect(z17.length).toBeGreaterThan(0);
    // Some z17 border siblings lie outside FINE_ZONES -> hasFineImagery must be false for them
    expect(z17.some((t) => !hasFineImagery(t, FINE_ZONES))).toBe(true);
    expect(z17.some((t) => hasFineImagery(t, FINE_ZONES))).toBe(true);

    // Middleware must return 204 (not 404) for missing tile paths so Chromium emits 0 console errors
    const plugin = sceneryCachePlugin();
    let middleware: ((req: { url?: string }, res: { statusCode: number; setHeader: () => void; end: (b?: string) => void }, next: () => void) => void) | null = null;
    (plugin.configureServer as (s: { middlewares: { use: (fn: unknown) => void } }) => void)({
      middlewares: { use: (fn) => { middleware = fn as typeof middleware; } },
    });
    expect(middleware).not.toBeNull();
    const res = { statusCode: 0, setHeader() {}, end() {} };
    middleware!({ url: '/scenery/imagery/17/0/0.jpg' }, res, () => {});
    expect(res.statusCode).toBe(204);
  });
});
