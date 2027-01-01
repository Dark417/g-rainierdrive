// P10-F10-T6: OSM guard rails and land-use extraction tool + runtime integration along the hero route.
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createEnu, type LatLon } from '../../src/engine/geo';
import { createBarrierFinder, createTreeFinder, type BarrierPiece } from '../../src/engine/scenery';
import { buildRoadGraph, type LoopRoadsJson, type RoadEdge } from '../../src/engine/world';
import { ORIGIN, cityWorld, game } from '../../src/games/rainier-drive';
import { TREE_LINE_M, forest, forestDensity } from '../../src/games/rainier-drive/forest';
import { ROADSIDE_DATA, createOsmBarriers, createOsmLandUse, type RoadsideData } from '../../src/games/rainier-drive/roadside-data';
import { barrierRule } from '../../src/games/rainier-drive/sidewalk';
import type { PbfHandlers } from '../../tools/lib/pbf';
import {
  barrierKindOf,
  landKindOf,
  polylineLengthM,
  readRoadsideWays,
  ringAreaM2,
  roadsideJson,
  selectRoadside,
  simplifyPolyline,
  simplifyRing,
  type RoadsideWay,
} from '../../tools/lib/roadside-select';

function segDist2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

const crossesRoad = (p: BarrierPiece, e: RoadEdge): boolean => {
  const side = (ax: number, az: number, bx: number, bz: number, x: number, z: number): number =>
    Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax));
  for (let k = 1; k < e.points.length; k++) {
    const a = e.points[k - 1], b = e.points[k];
    if (Math.abs((a.y + b.y) / 2 - (p.a.y + p.b.y) / 2) > 3) continue;
    if (side(a.x, a.z, b.x, b.z, p.a.x, p.a.z) * side(a.x, a.z, b.x, b.z, p.b.x, p.b.z) < 0
      && side(p.a.x, p.a.z, p.b.x, p.b.z, a.x, a.z) * side(p.a.x, p.a.z, p.b.x, p.b.z, b.x, b.z) < 0) return true;
  }
  return false;
};

describe('roadside selection tool (small synthetic samples)', () => {
  it('classifies OSM barrier and landuse/natural tags accurately', () => {
    expect(barrierKindOf({ barrier: 'guard_rail' })).toBe('steel');
    expect(barrierKindOf({ barrier: 'cable_barrier' })).toBe('steel');
    expect(barrierKindOf({ barrier: 'jersey_barrier' })).toBe('concrete');
    expect(barrierKindOf({ barrier: 'fence' })).toBeNull();
    expect(barrierKindOf({})).toBeNull();

    expect(landKindOf({ landuse: 'forest' })).toBe('forest');
    expect(landKindOf({ natural: 'wood' })).toBe('forest');
    expect(landKindOf({ natural: 'scrub' })).toBe('scrub');
    expect(landKindOf({ landuse: 'residential' })).toBe('urban');
    expect(landKindOf({ landuse: 'commercial' })).toBe('urban');
    expect(landKindOf({ landuse: 'farmland' })).toBe('open');
    expect(landKindOf({ natural: 'water' })).toBe('water');
    expect(landKindOf({ natural: 'peak' })).toBeNull();
  });

  it('simplifies polylines and closed rings while preserving shape', () => {
    // 200 m straight east line with redundant collinear intermediate points
    const degLon = 1 / (111_320 * Math.cos((ORIGIN.lat * Math.PI) / 180));
    const straight: [number, number][] = [0, 20, 60, 120, 200].map((m) => [ORIGIN.lat, ORIGIN.lon + m * degLon]);
    const simp = simplifyPolyline(straight, 1);
    expect(simp.length).toBe(2);
    expect(polylineLengthM(simp)).toBeCloseTo(200, 0);

    // 100 m x 100 m square with extra midpoints along edges
    const degLat = 1 / 111_320;
    const sq: [number, number][] = [
      [ORIGIN.lat, ORIGIN.lon],
      [ORIGIN.lat, ORIGIN.lon + 50 * degLon],
      [ORIGIN.lat, ORIGIN.lon + 100 * degLon],
      [ORIGIN.lat + 100 * degLat, ORIGIN.lon + 100 * degLon],
      [ORIGIN.lat + 100 * degLat, ORIGIN.lon],
      [ORIGIN.lat, ORIGIN.lon],
    ];
    const ring = simplifyRing(sq, 1);
    expect(ring.length).toBe(4);
    expect(ringAreaM2(ring)).toBeGreaterThan(9500);
    expect(ringAreaM2(ring)).toBeLessThan(10500);
  });

  it('selects near barriers, enclosing land polygons, drops far ways, and enforces maxBytes', () => {
    const enu = createEnu(ORIGIN);
    const ll = (x: number, z: number): [number, number] => {
      const p = enu.toLatLon({ x, y: 0, z });
      return [p.lat, p.lon];
    };
    const route: LatLon[] = [0, 100, 200, 300].map((z) => enu.toLatLon({ x: 0, y: 0, z }));
    const ways: RoadsideWay[] = [
      // 10 m right of route -> kept as steel
      { id: 1, tags: { barrier: 'guard_rail' }, pts: [ll(10, 20), ll(10, 120), ll(10, 220)] },
      // 8 m left of route -> kept as concrete
      { id: 2, tags: { barrier: 'jersey_barrier' }, pts: [ll(-8, 50), ll(-8, 150)] },
      // 500 m away -> dropped
      { id: 3, tags: { barrier: 'guard_rail' }, pts: [ll(500, 0), ll(500, 200)] },
      // Huge forest polygon whose corners are 600 m from route, yet encloses route -> kept!
      { id: 4, tags: { natural: 'wood' }, pts: [ll(-600, -600), ll(600, -600), ll(600, 600), ll(-600, 600), ll(-600, -600)] },
      // Nearby lake 40..140 m east -> kept
      { id: 5, tags: { natural: 'water' }, pts: [ll(40, 50), ll(140, 50), ll(140, 150), ll(40, 150), ll(40, 50)] },
      // Distant commercial lot 1 km away -> dropped
      { id: 6, tags: { landuse: 'commercial' }, pts: [ll(1000, 0), ll(1100, 0), ll(1100, 100), ll(1000, 100), ll(1000, 0)] },
      // Unclosed landuse way -> ignored
      { id: 7, tags: { landuse: 'forest' }, pts: [ll(20, 0), ll(80, 0), ll(80, 80), ll(20, 80)] },
    ];

    // Also exercise readRoadsideWays via an in-memory fake PBF scan
    const fakeScan = (h: PbfHandlers) => {
      let nid = 1;
      const wayRefs: { w: RoadsideWay; refs: number[] }[] = [];
      for (const w of ways) {
        const refs: number[] = [];
        for (let i = 0; i < w.pts.length; i++) {
          const closed = i === w.pts.length - 1 && w.pts[i][0] === w.pts[0][0] && w.pts[i][1] === w.pts[0][1];
          if (closed) { refs.push(refs[0]); continue; }
          const id = nid++;
          h.node?.(id, w.pts[i][0], w.pts[i][1]);
          refs.push(id);
        }
        wayRefs.push({ w, refs });
      }
      for (const { w, refs } of wayRefs) h.way?.(w.id, () => refs, (k) => w.tags[k]);
    };

    const read = readRoadsideWays([fakeScan], route, 0.05);
    expect(read.map((w) => w.id).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);

    const selected = selectRoadside(read, route, { maxBytes: 50_000 });
    expect(selected.barriers.map((b) => b.kind)).toEqual(['steel', 'concrete']);
    expect(selected.land.map((l) => l.kind).sort()).toEqual(['forest', 'water']);
    expect(() => roadsideJson(selected, 100)).toThrow(/over 100/);
    expect(Buffer.byteLength(roadsideJson(selected, 50_000), 'utf8')).toBeLessThan(50_000);
  });

  it('keeps a straight OSM barrier whose endpoints are outside the corridor but whose middle passes inside', () => {
    const enu = createEnu(ORIGIN);
    const ll = (x: number, z: number): [number, number] => {
      const p = enu.toLatLon({ x, y: 0, z });
      return [p.lat, p.lon];
    };
    const route: LatLon[] = [0, 100, 200, 300].map((z) => enu.toLatLon({ x: 0, y: 0, z }));
    const ways: RoadsideWay[] = [
      // Both ends are 80 m away from the route (outside 45 m), but the straight middle passes 10 m from the route
      { id: 10, tags: { barrier: 'guard_rail' }, pts: [ll(10, -80), ll(10, 380)] },
      // Both ends are 80 m away and the segment crosses the route at z = 150
      { id: 11, tags: { barrier: 'jersey_barrier' }, pts: [ll(-80, 150), ll(80, 150)] },
      // Straight segment staying 60 m away everywhere -> must still be dropped
      { id: 12, tags: { barrier: 'guard_rail' }, pts: [ll(60, -80), ll(60, 380)] },
    ];
    const selected = selectRoadside(ways, route, { barrierDistM: 45, maxBytes: 50_000 });
    expect(selected.barriers.map((b) => b.kind)).toEqual(['steel', 'concrete']);
  });

  it('filters OSM barrier pieces with osm.covered so each side of the corridor edge uses only one source', () => {
    const enu = createEnu(ORIGIN);
    const ll = (x: number, z: number): [number, number] => {
      const p = enu.toLatLon({ x, y: 0, z });
      return [p.lat, p.lon];
    };
    // Straight 200 m motorway running along x = 0, z = 0..200
    const roads: LoopRoadsJson = {
      meta: { source: 'test', fetchedAt: '2027-01-01', origin: [ORIGIN.lat, ORIGIN.lon], gridBbox: [0, 0, 0, 0] },
      nodes: { '1': ll(0, 0), '2': ll(0, 200) },
      ways: [{
        id: 1, name: 'Test Hwy', ref: 'I-5', highway: 'motorway',
        lanes: 2, oneway: true, bridge: false, tunnel: false, covered: false, nodes: [1, 2],
      }],
    };
    const graph = buildRoadGraph(roads, enu);
    const rule = (_e: RoadEdge, side: 1 | -1) => (side === 1 ? { kind: 'concrete' as const, offset: 1, bendsOnly: false } : null);
    // OSM steel rail runs across the corridor boundary z = 100 (inside for z <= 100, outside for z > 100)
    const osm = {
      polylines: [{ kind: 'steel' as const, points: [{ x: 12, y: 0, z: 0 }, { x: 12, y: 0, z: 200 }] }],
      covered: (_x: number, z: number) => z <= 100,
    };
    const finder = createBarrierFinder(graph, rule, () => false, osm);
    const pieces = finder.near({ x: 0, y: 0, z: 100 }, 250, 1000);
    const inside = pieces.filter((p) => (p.a.z + p.b.z) / 2 <= 100);
    const outside = pieces.filter((p) => (p.a.z + p.b.z) / 2 > 100);

    // Inside covered: only OSM steel pieces, no rule concrete
    expect(inside.length).toBeGreaterThan(10);
    expect(inside.every((p) => p.kind === 'steel')).toBe(true);
    // Outside covered: only rule concrete pieces, no OSM steel leaking past the corridor edge
    expect(outside.length).toBeGreaterThan(10);
    expect(outside.every((p) => p.kind === 'concrete')).toBe(true);
  });
});

describe('data/roadside.json and runtime integration (P10-F10-T6)', () => {
  it('data/roadside.json is under 500 KB and holds real OSM barriers and land-use polygons', () => {
    const file = resolve(__dirname, '../../data/roadside.json');
    const bytes = statSync(file).size;
    console.log(`data/roadside.json: ${(bytes / 1000).toFixed(1)} KB, ${ROADSIDE_DATA.barriers.length} barriers, ${ROADSIDE_DATA.land.length} land polygons`);
    expect(bytes).toBeLessThan(500_000);
    expect(ROADSIDE_DATA.attribution).toContain('OpenStreetMap');
    expect(ROADSIDE_DATA.route.length).toBeGreaterThan(50);
    expect(ROADSIDE_DATA.barriers.length).toBeGreaterThan(100);
    const steelCount = ROADSIDE_DATA.barriers.filter((b) => b.kind === 'steel').length;
    const concreteCount = ROADSIDE_DATA.barriers.filter((b) => b.kind === 'concrete').length;
    expect(steelCount).toBeGreaterThan(50);
    expect(concreteCount).toBeGreaterThan(10);
    const km = ROADSIDE_DATA.barriers.reduce((s, b) => s + polylineLengthM(b.pts), 0) / 1000;
    expect(km).toBeGreaterThan(40);
    const kinds = new Set(ROADSIDE_DATA.land.map((l) => l.kind));
    for (const k of ['forest', 'urban', 'open', 'water', 'scrub'] as const) expect(kinds.has(k)).toBe(true);
  });

  it('at least 90% of guard rails along the hero route are within 5 m of OSM, none on or crossing a road', () => {
    const { enu, graph, corridor } = cityWorld();
    const osm = createOsmBarriers(enu);
    const finder = createBarrierFinder(graph, barrierRule, (p) => corridor.onRoad!(p), osm);

    // Spatial index over OSM barrier segments for fast ground-truth distance checks
    const CELL = 400;
    const segGrid = new Map<string, [number, number, number, number][]>();
    for (const poly of osm.polylines) {
      for (let i = 1; i < poly.points.length; i++) {
        const a = poly.points[i - 1], b = poly.points[i];
        const seg: [number, number, number, number] = [a.x, a.z, b.x, b.z];
        for (let cx = Math.floor((Math.min(a.x, b.x) - 10) / CELL); cx <= Math.floor((Math.max(a.x, b.x) + 10) / CELL); cx++) {
          for (let cz = Math.floor((Math.min(a.z, b.z) - 10) / CELL); cz <= Math.floor((Math.max(a.z, b.z) + 10) / CELL); cz++) {
            const k = `${cx},${cz}`;
            let list = segGrid.get(k);
            if (!list) segGrid.set(k, (list = []));
            list.push(seg);
          }
        }
      }
    }
    const distToOsm = (x: number, z: number): number => {
      const list = segGrid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`);
      if (!list) return Infinity;
      let best = Infinity;
      for (const [ax, az, bx, bz] of list) {
        const d = segDist2D(x, z, ax, az, bx, bz);
        if (d < best) best = d;
      }
      return best;
    };

    const pts = game.routes.hero.map((p) => enu.toLocal(p));
    const seen = new Set<string>();
    let total = 0, within5 = 0, on = 0, across = 0;
    for (let i = 0; i < pts.length; i += 20) {
      const { edge } = graph.nearestEdge(pts[i], { planar: true });
      const pieces = finder.near({ ...pts[i], y: edge.points[0].y }, 380, 1e9);
      for (const p of pieces) {
        const mx = (p.a.x + p.b.x) / 2, my = (p.a.y + p.b.y) / 2, mz = (p.a.z + p.b.z) / 2;
        if (!osm.covered!(mx, mz)) continue; // only evaluate pieces on the hero route corridor
        const key = `${Math.round(mx * 2)},${Math.round(mz * 2)},${p.kind}`;
        if (seen.has(key)) continue;
        seen.add(key);
        total++;
        if (distToOsm(mx, mz) <= 5) within5++;
        if ([p.a, p.b, { x: mx, y: my, z: mz }].some((q) => corridor.onRoad!(q))) on++;
        if (graph.edgesNear(mx - 5, mz - 5, mx + 5, mz + 5).some((e) => crossesRoad(p, e))) across++;
      }
    }
    const share = total > 0 ? within5 / total : 0;
    console.log(`hero route OSM guard rails: ${within5}/${total} (${(share * 100).toFixed(1)}%) within 5 m of OSM, onRoad=${on}, across=${across}`);
    expect(total).toBeGreaterThan(2000);
    expect(share).toBeGreaterThanOrEqual(0.9);
    expect(on).toBe(0);
    expect(across).toBe(0);

    // Outside the hero corridor (e.g. I-5 near Bellingham or I-84), rule-based guard rails still work as fallback
    const far = enu.toLocal({ lat: 48.7519, lon: -122.4787 });
    const farPieces = finder.near(far, 1200, 500);
    expect(farPieces.length).toBeGreaterThan(10);
  }, 180_000);

  it('OSM land use replaces forestDensity rules and prioritizes water/urban over forest', () => {
    const hills = { lat: 46.76, lon: -121.96 };
    const yakima = { lat: 46.6, lon: -120.5 };
    // OSM overrides regional heuristics
    expect(forestDensity(hills, 600, 800, 0.2, 'water')).toBe(0);
    expect(forestDensity(yakima, 600, 800, 0.1, 'forest')).toBeGreaterThan(0.8);
    expect(forestDensity(hills, 600, 800, 0.9, 'open')).toBeLessThan(0.1);
    expect(forestDensity(hills, 600, 800, 0.9, 'urban')).toBeLessThan(0.05);
    expect(forestDensity(hills, 600, 800, 0.5, 'scrub')).toBeGreaterThan(0.2);
    expect(forestDensity(hills, TREE_LINE_M, 100, 0.5, 'forest')).toBe(0);

    // Priority check on synthetic overlapping polygons (water inside forest -> water)
    const enu = createEnu(ORIGIN);
    const ll = (x: number, z: number): [number, number] => {
      const p = enu.toLatLon({ x, y: 0, z });
      return [p.lat, p.lon];
    };
    const synthetic: RoadsideData = {
      attribution: 'test',
      barrierCorridorM: 45,
      route: [],
      barriers: [],
      land: [
        { kind: 'forest', ring: [ll(-100, -100), ll(100, -100), ll(100, 100), ll(-100, 100)] },
        { kind: 'water', ring: [ll(-20, -20), ll(20, -20), ll(20, 20), ll(-20, 20)] },
      ],
    };
    const lookup = createOsmLandUse(enu, synthetic);
    expect(lookup(0, 0)).toBe('water');
    expect(lookup(60, 0)).toBe('forest');
    expect(lookup(200, 0)).toBeNull();

    // Real data/roadside.json resolves forest, urban, open, and water inside the hero corridor
    const { enu: worldEnu, graph } = cityWorld();
    const realLand = createOsmLandUse(worldEnu);
    const found = new Set<string>();
    for (const area of ROADSIDE_DATA.land) {
      let cx = 0, cz = 0;
      for (const [lat, lon] of area.ring) {
        const p = worldEnu.toLocal({ lat, lon });
        cx += p.x; cz += p.z;
      }
      const k = realLand(cx / area.ring.length, cz / area.ring.length);
      if (k) found.add(k);
    }
    expect(found.has('forest')).toBe(true);
    expect(found.has('urban')).toBe(true);
    expect(found.has('open')).toBe(true);
    expect(found.has('water')).toBe(true);

    // Tree finder wired with OSM land use produces trees cleanly in forest and respects road clearance
    const treeFinder = createTreeFinder(graph, forest((p) => worldEnu.toLatLon(p), () => false, realLand));
    const sr706 = worldEnu.toLocal({ lat: 46.757, lon: -121.96 });
    expect(treeFinder.near(sr706, 300).length).toBeGreaterThan(200);
  }, 120_000);
});
