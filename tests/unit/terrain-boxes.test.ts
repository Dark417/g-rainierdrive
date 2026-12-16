// P10-F10-T4: real terrain at Rainier: its tiles are in the download plan, they never cover the mountain road, and the
// coarse far terrain inside the box is a part of its own that can be hidden.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { BufferGeometry, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { buildFarMountains } from '../../src/engine/scenery/far';
import { buildTileGeometry, selectRemovableTiles, siteCovered } from '../../src/engine/scenery/open-data';
import { SITE_WHOLE_ZOOM, distToBox, latLonToTile, selectQuadtreeTiles, tileLocalBounds, type GeoBbox } from '../../src/engine/scenery/tiles';
import { LAUNCHES, ORIGIN, cityWorld, game } from '../../src/games/rainier-drive';
import { makeRoadHeightQuery } from '../../src/games/rainier-drive/city-scene';
import { planScenery, tilesForBbox, type SceneryAreasConfig } from '../../tools/lib/scenery-plan';

const cfg = JSON.parse(readFileSync(resolve(__dirname, '../../data/scenery-areas.json'), 'utf8')) as SceneryAreasConfig;
const { rainier, issaquahAlps: alps } = cfg.sites!;
const ONE = { ...cfg, sites: { rainier } };

describe('terrain box at Rainier', () => {
  it('its tiles are planned, few enough for a small extra download, and hold the road from Ashford to Paradise and the summit', () => {
    const plan = planScenery(ONE), without = planScenery({ ...cfg, sites: undefined });
    expect(plan.terrain.length - without.terrain.length).toBeLessThan(80); // about 120 KB each
    expect(plan.imagery.length - without.imagery.length).toBeLessThan(250);
    expect(plan.terrain.filter((t) => t.z === 12).length).toBeGreaterThanOrEqual(tilesForBbox(rainier.box, 12).length);
    for (const [lat, lon] of [[46.757, -121.96], [46.7865, -121.7366], [46.8523, -121.7603]]) {
      expect(lat > rainier.box[0] && lat < rainier.box[2] && lon > rainier.box[1] && lon < rainier.box[3]).toBe(true);
    }
  });

  it('the box of Mount Si and Tiger Mountain (P12-F1-T1) holds both launch places, is a small download, and is not loaded at the start of the city', () => {
    const plan = planScenery(cfg), without = planScenery(ONE);
    const extra = { terrain: plan.terrain.length - without.terrain.length, imagery: plan.imagery.length - without.imagery.length };
    console.log(`Mount Si and Tiger Mountain: ${extra.terrain} terrain and ${extra.imagery} picture tiles more`);
    expect(extra.terrain).toBeGreaterThan(0);
    expect(extra.terrain).toBeLessThan(60);
    expect(extra.imagery).toBeLessThan(150);
    for (const id of ['mountSi', 'tigerMountain']) {
      const { lat, lon } = LAUNCHES.find((l) => l.id === id)!.at;
      expect(lat > alps.box[0] && lat < alps.box[2] && lon > alps.box[1] && lon < alps.box[3], id).toBe(true);
    }
    const enu = createEnu(ORIGIN), a = enu.toLocal({ lat: alps.box[2], lon: alps.box[1] }), b = enu.toLocal({ lat: alps.box[0], lon: alps.box[3] });
    expect(distToBox(0, 0, { minX: a.x, maxX: b.x, minZ: a.z, maxZ: b.z })).toBeGreaterThan(alps.reachM! + 2000);
    // the near area and the box never want the same tile: they share no column of the coarsest zoom
    expect(Math.floor(latLonToTile(cfg.near[0], cfg.near[3], 11).x)).toBeLessThan(Math.floor(latLonToTile(alps.box[0], alps.box[1], 11).x));
  });

  it('the far terrain inside the box is split off without losing or doubling a triangle', async () => {
    const enu = createEnu(ORIGIN);
    const dem = { w: 2, h: 2, heights: new Float32Array([900, 1400, 1200, 1700]) };
    const build = (sites: GeoBbox[]) => buildFarMountains(enu, rainier.box, cfg.near, async () => dem, async () => null, 10, () => 0, undefined, sites);
    const tris = (g: BufferGeometry): number => g.getIndex()!.count / 3;
    const count = (group: { children: unknown[] }) => {
      let main = 0, site = 0;
      for (const m of group.children as Mesh[]) {
        main += tris(m.geometry);
        for (const c of m.children as Mesh[]) {
          expect(c.userData.site).toBe(0);
          site += tris(c.geometry);
        }
      }
      return { main, site };
    };
    const whole = count((await build([])).group), split = count((await build([rainier.box])).group);
    expect(whole.site).toBe(0);
    expect(split.site).toBeGreaterThan(1000);
    expect(split.main + split.site).toBe(whole.main);
  });

  it.each([[30_000, 'far off'], [16_000, 'nearer'], [9_000, 'near the edge'], [0, 'at the edge'], [-12_000, 'inside']])('where the site has its own terrain, beside its box too, the coarse terrain is hidden, and nowhere else: %i m west of the box (%s)', async (west) => {
    const enu = createEnu(ORIGIN), dem = { w: 2, h: 2, heights: new Float32Array([900, 1400, 1200, 1700]) };
    const { group } = await buildFarMountains(enu, rainier.box, cfg.near, async () => dem, async () => null, 10, () => 0, undefined, [rainier.box]);
    const edge = enu.toLocal({ lat: (rainier.box[0] + rainier.box[2]) / 2, lon: rainier.box[1] });
    const own = selectQuadtreeTiles({ x: edge.x - west, z: edge.z }, enu, { nearBbox: rainier.box, detail: 'medium', minZoom: 11, maxZoom: 16, wholeZoom: SITE_WHOLE_ZOOM });
    const drawn = new Set(own.map((t) => `${t.z}/${t.x}/${t.y}`));
    const covers = (x: number, z: number): boolean => {
      const ll = enu.toLatLon({ x, y: 0, z });
      return [11, 12, 13, 14, 15, 16].some((zoom) => { const t = latLonToTile(ll.lat, ll.lon, zoom); return drawn.has(`${zoom}/${Math.floor(t.x)}/${Math.floor(t.y)}`); });
    };
    let both = 0, neither = 0, seen = 0;
    const check = (m: Mesh, hidden: boolean): void => {
      const P = m.geometry.getAttribute('position'), I = m.geometry.getIndex()!;
      for (let k = 0; k < I.count; k += 3) {
        const at = (get: (i: number) => number): number => (get(I.getX(k)) + get(I.getX(k + 1)) + get(I.getX(k + 2))) / 3;
        const own = covers(at((i) => P.getX(i)), at((i) => P.getZ(i)));
        seen++;
        if (own && !hidden) both++;
        if (!own && hidden) neither++;
      }
    };
    for (const m of group.children as Mesh[]) {
      check(m, false);
      for (const c of m.children as Mesh[]) check(c, c.userData.tile ? drawn.has(c.userData.tile) : true);
    }
    expect(seen).toBeGreaterThan(5000);
    expect({ both, neither }).toEqual({ both: 0, neither: 0 });
  });

  it('the coarse terrain stays hidden through a LOD change, and comes back after the camera has left', () => {
    const active = new Set<string>();
    expect(siteCovered(false, ['12/656/1449'], active)).toBe(false); // still loading: the coarse terrain shows
    active.add('12/656/1449');
    let on = siteCovered(false, ['12/656/1449'], active);
    expect(on).toBe(true);
    // the car comes nearer: four finer tiles are wanted, none or some are built, the old one still covers them
    const finer = ['13/1312/2898', '13/1313/2898', '13/1312/2899', '13/1313/2899'];
    for (const built of [0, 1, 2, 3]) {
      if (built) active.add(finer[built - 1]);
      expect(selectRemovableTiles(active, new Set(finer))).toEqual([]);
      on = siteCovered(on, finer, active);
      expect(on, `${built} of 4 built`).toBe(true);
    }
    on = siteCovered(on, [], active);
    expect(on).toBe(false);
    expect(siteCovered(on, finer, new Set())).toBe(false);
  });

  it.each([['Ashford to Paradise', rainier], ['I-90 and North Bend Way past Tiger Mountain and Mount Si', alps]] as const)('the terrain tiles near the car stay under the road, on a slope of 60 %% too: %s', (name, { box }) => {
    const { enu, graph, corridor } = cityWorld();
    const roadHeight = makeRoadHeightQuery(graph, (p) => corridor.surfaceHeight(p));
    const road = box === rainier.box ? game.routes.hero.map((p) => enu.toLocal(p))
      : graph.edges.filter((e) => !e.tunnel && !e.covered && (/\bI 90\b/.test(e.ref) || /North Bend/.test(e.name))).flatMap((e) => e.points);
    const pts = road.filter((p) => {
      const ll = enu.toLatLon(p);
      return ll.lat > box[0] && ll.lat < box[2] && ll.lon > box[1] && ll.lon < box[3];
    });
    expect(pts.length).toBeGreaterThan(500);
    let worst = -Infinity, seen = 0, covered = 0, where = '';
    for (let i = 0; i < pts.length; i += 45) {
      const p = pts[i], ll = enu.toLatLon(p);
      const leaf = selectQuadtreeTiles(p, enu, { nearBbox: box, minZoom: 11, maxZoom: 16 })[0];
      expect(leaf.z).toBe(16);
      const t = latLonToTile(ll.lat, ll.lon, 16), id = { z: 16, x: Math.floor(t.x), y: Math.floor(t.y) };
      const b = tileLocalBounds(id, enu);
      const y0 = corridor.surfaceHeight(p)!;
      const hill = (x: number, z: number): number => y0 + 0.6 * (x - p.x) + 0.3 * (z - p.z) + 8 * Math.sin(x / 30);
      const { geo } = buildTileGeometry(id, b, enu, (u, v) => hill(b.minX + u * (b.maxX - b.minX), b.minZ + v * (b.maxZ - b.minZ)), roadHeight);
      const P = geo.getAttribute('position').array, I = geo.getIndex()!.array;
      for (const q of pts.slice(Math.max(0, i - 6), i + 7)) {
        // on a bridge, and one grid step before it, the made-up hill is no guide: the real ground falls away there
        if ([[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]].some(([dx, dz]) => graph.nearestEdge({ x: q.x + dx, y: 0, z: q.z + dz }, { planar: true }).edge.bridge)) continue;
        const road = corridor.surfaceHeight(q)!;
        for (let k = 0; k < 32 * 32 * 6; k += 3) {
          const [A, B, C] = [I[k] * 3, I[k + 1] * 3, I[k + 2] * 3];
          const det = (P[B + 2] - P[C + 2]) * (P[A] - P[C]) + (P[C] - P[B]) * (P[A + 2] - P[C + 2]);
          const u = ((P[B + 2] - P[C + 2]) * (q.x - P[C]) + (P[C] - P[B]) * (q.z - P[C + 2])) / det;
          const v = ((P[C + 2] - P[A + 2]) * (q.x - P[C]) + (P[A] - P[C]) * (q.z - P[C + 2])) / det;
          if (u < 0 || v < 0 || u + v > 1) continue;
          seen++;
          const over = u * P[A + 1] + v * P[B + 1] + (1 - u - v) * P[C + 1] - road;
          if (over > 0) covered++;
          if (over > worst) { worst = over; where = JSON.stringify(enu.toLatLon(q)) + ' ' + JSON.stringify(roadHeight(q.x, q.z)) + road; }
        }
      }
    }
    console.log(`${name}: ${seen} road points, terrain at most ${worst.toFixed(2)} m over the road, at ${where}`);
    expect(seen).toBeGreaterThan(80);
    // the park entrance: the way in and the way out run 14 m apart at different heights, and one grid point serves both
    expect(covered).toBeLessThanOrEqual(1);
    expect(worst).toBeLessThan(0.5);
  }, 120_000);
});
