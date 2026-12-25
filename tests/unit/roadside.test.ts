// P10-F10-T2: guard rails and barriers stand beside the road and close no junction; country roads have a level shoulder.
import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { createBarrierFinder, type BarrierPiece } from '../../src/engine/scenery';
import { buildCorridor, buildRoadGraph, partitionCorridorChunks, type LoopRoadsJson, type RoadEdge, type RoadGraph } from '../../src/engine/world';
import { ORIGIN, cityWorld, game } from '../../src/games/rainier-drive';
import { CURB_M, MOTORWAY_SHOULDER_M, SIDEWALK, SIDEWALK_M, barrierRule, createCurbed, motorwayShoulders, splitStrip } from '../../src/games/rainier-drive/sidewalk';

const crosses = (p: BarrierPiece, e: RoadEdge): boolean => {
  const side = (ax: number, az: number, bx: number, bz: number, x: number, z: number): number => Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax));
  for (let k = 1; k < e.points.length; k++) {
    const a = e.points[k - 1], b = e.points[k];
    if (Math.abs((a.y + b.y) / 2 - p.a.y) > 3) continue;
    if (side(a.x, a.z, b.x, b.z, p.a.x, p.a.z) !== side(a.x, a.z, b.x, b.z, p.b.x, p.b.z)
      && side(p.a.x, p.a.z, p.b.x, p.b.z, a.x, a.z) !== side(p.a.x, p.a.z, p.b.x, p.b.z, b.x, b.z)) return true;
  }
  return false;
};

describe('guard rails', () => {
  it('along the hero route: many, none on a road, none across a side road', () => {
    const { enu, graph, corridor } = cityWorld();
    const finder = createBarrierFinder(graph, barrierRule, (p) => corridor.onRoad!(p));
    const pts = game.routes.hero.map((p) => enu.toLocal(p));
    let on = 0, across = 0, total = 0, mountain = 0, most = 0;
    for (let i = 0; i < pts.length; i += 40) {
      const { edge } = graph.nearestEdge(pts[i], { planar: true });
      const pieces = finder.near({ ...pts[i], y: edge.points[0].y }, 380, 1e9);
      most = Math.max(most, pieces.length);
      for (const p of pieces) {
        total++;
        if (p.kind === 'steel' && p.a.y > 600) mountain++;
        const mid = { x: (p.a.x + p.b.x) / 2, y: (p.a.y + p.b.y) / 2, z: (p.a.z + p.b.z) / 2 };
        if ([p.a, p.b, mid].some((q) => corridor.onRoad!(q))) on++;
        if (graph.edgesNear(mid.x - 5, mid.z - 5, mid.x + 5, mid.z + 5).some((e) => crosses(p, e))) across++;
        expect(Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z)).toBeLessThan(9);
      }
    }
    console.log(`hero route: ${total} pieces, ${mountain} of them steel above 600 m, at most ${most} around the car`);
    expect(total).toBeGreaterThan(5000);
    expect(mountain).toBeGreaterThan(100);
    expect(on).toBe(0);
    expect(across).toBe(0);
    expect(most).toBeLessThan(6000); // the layer draws the nearest 4000
  }, 180_000);

  it('on a country road only the outside of a bend has a rail', () => {
    // 200 m north, a right-hand quarter turn of 60 m radius, 200 m east; a degree of latitude = 111,320 m here
    const line: [number, number][] = [[0, 0], [0, 200]];
    for (let k = 1; k <= 9; k++) { const a = (k / 9) * (Math.PI / 2); line.push([60 - 60 * Math.cos(a), 200 + 60 * Math.sin(a)]); }
    line.push([260, 260]);
    const nodes = Object.fromEntries(line.map(([x, n], i) => [i + 1, [ORIGIN.lat + n / 111_320, ORIGIN.lon + x / (111_320 * Math.cos((ORIGIN.lat * Math.PI) / 180))]]));
    const way = { id: 1, name: '', ref: '', highway: 'secondary', lanes: 2, oneway: false, bridge: false, tunnel: false, covered: false, nodes: line.map((_, i) => i + 1) };
    const graph = buildRoadGraph({ meta: { source: '', fetchedAt: '', origin: [0, 0], gridBbox: [0, 0, 0, 0] }, nodes, ways: [way] } as unknown as LoopRoadsJson, createEnu(ORIGIN));
    const pieces = createBarrierFinder(graph, () => ({ kind: 'steel', offset: 3, bendsOnly: true }), () => false).near({ x: 60, y: 0, z: -200 }, 500, 1e9);
    expect(pieces.length).toBeGreaterThan(15);
    for (const p of pieces) {
      const r = Math.hypot(p.a.x - 60, p.a.z + 200); // from the centre of the turn
      if (p.a.z < -200 && p.a.x < 60) expect(r).toBeGreaterThan(64); // 60 + 3.5 + 3, less the corners of the line
      expect(p.a.z).toBeLessThan(-120); // not on the straight from the south
    }
  });
});

/** A road of `points` (x, z); only what sidewalk.ts asks of it. */
const road = (id: number, highway: string, width: number, points: [number, number][]): RoadEdge =>
  ({ id, highway, width, points: points.map(([x, z]) => ({ x, y: 5, z })), bridge: false, tunnel: false, covered: false, layer: 0, oneway: true }) as unknown as RoadEdge;
/** Finds roads like the real graph: whole squares of 200 m, so a road just across a border is not in the answer. */
const graphOf = (...edges: RoadEdge[]): RoadGraph => {
  const cell = (v: number) => Math.floor(v / 200);
  return { edges, edgesNear: (x0: number, z0: number, x1: number, z1: number) => edges.filter((e) => e.points.some((p) => cell(p.x) >= cell(x0) && cell(p.x) <= cell(x1) && cell(p.z) >= cell(z0) && cell(p.z) <= cell(z1))) } as unknown as RoadGraph;
};

describe('roads along the border of a 200 m square (review PR #23, findings 2 and 3)', () => {
  it('a ramp has its shoulder on both sides', () => {
    const ramp = road(0, 'motorway_link', 5.5, [[199.5, 20], [199.5, 100], [199.5, 180]]);
    const west = [196.75, 5.04, 40, 196.75, 5.04, 60], east = [202.25, 5.04, 40, 202.25, 5.04, 60];
    const s = motorwayShoulders(graphOf(ramp), new Float32Array([...west, ...east]))!;
    expect(s.positions.length).toBe(24); // two strips of four corners
    expect(s.lines[0]).toBeCloseTo(196.75 + MOTORWAY_SHOULDER_M, 3);
    expect(s.lines[6]).toBeCloseTo(202.25 - MOTORWAY_SHOULDER_M, 3);
  });

  it('the sidewalk of a wide street stays a sidewalk beside a country road', () => {
    const street = road(0, 'primary', 21, [[199.5, 20], [199.5, 100], [199.5, 180]]), lane = road(1, 'tertiary', 7, [[320, 20], [320, 180]]);
    const strip = new Float32Array([210, 5.08, 40, 212.8, 5.08, 40, 210, 5.08, 60]);
    const { town, country } = splitStrip(graphOf(street, lane), (e) => e.id === 0, () => CURB_M, strip, new Uint32Array([0, 1, 2]));
    expect([town.length, country.length]).toEqual([3, 0]);
  });
});

describe('shoulder', () => {
  it('level with the road in the country, a curb in town; the drivable outline is the same', () => {
    const { enu, graph, corridor } = cityWorld();
    const beside = (lat: number, lon: number): number[] => {
      const p = enu.toLocal({ lat, lon });
      const out: number[] = [];
      for (const e of graph.edgesNear(p.x - 400, p.z - 400, p.x + 400, p.z + 400)) {
        if (SIDEWALK.hard!(e) || e.length < 60) continue;
        const k = Math.max(1, e.points.length >> 1), a = e.points[k - 1], b = e.points[k], L = Math.hypot(b.x - a.x, b.z - a.z);
        const d = e.width / 2 + SIDEWALK_M / 2, q = { x: (a.x + b.x) / 2 - ((b.z - a.z) / L) * d, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 + ((b.x - a.x) / L) * d };
        if (corridor.contains(q, 0)) out.push(corridor.curbRise!(q));
      }
      return out;
    };
    const rural = beside(46.757, -121.96), town = beside(47.6062, -122.334);
    expect(rural.length).toBeGreaterThan(0);
    expect(Math.max(...rural)).toBe(0);
    expect(Math.max(...town)).toBeCloseTo(CURB_M, 3);

    const all = buildCorridor(graph, { spawnY: 0.6, layered: true, softStrip: SIDEWALK });
    const p = enu.toLocal({ lat: 46.757, lon: -121.96 }), S = corridor.regionSize!;
    const at = [Math.floor(p.x / S), Math.floor(p.z / S)] as const;
    expect(corridor.region!(...at)!.walls).toEqual(all.region!(...at)!.walls);
  }, 120_000);

  // Review PR #16 finding 4: I-5 had no visible shoulder.
  it('I-5 has a strip of asphalt between the white line and the wall; a city street has none, and the walls stay', () => {
    const { enu, graph, corridor } = cityWorld(), chunks = partitionCorridorChunks(corridor), S = chunks.chunkSize;
    // the chunks of the 2 km square round this point of I-5 (chunks were 2 km before P13-F0-T1)
    const p5 = enu.toLocal({ lat: 47.53, lon: -122.2705 }), n = 2_000 / S, i0 = Math.floor(p5.x / 2_000) * n, j0 = Math.floor(p5.z / 2_000) * n;
    let long = 0, area = 0, mouths = 0, ms = 0;
    for (let i = i0; i < i0 + n; i++) {
      for (let j = j0; j < j0 + n; j++) {
        const i5 = chunks.chunks.get(`${i},${j}`);
        if (!i5) continue;
        const before = i5.lines.slice(), t0 = performance.now();
        const s = motorwayShoulders(graph, i5.lines);
        ms = Math.max(ms, performance.now() - t0);
        expect(i5.lines).toEqual(before);
        if (!s) continue;
        expect(s.lines.length).toBe(before.length);
        const P = s.positions;
        for (let t = 0; t < P.length; t += 12) { // outer, inner, outer, inner
          const len = Math.hypot(P[t + 6] - P[t], P[t + 8] - P[t + 2]);
          long += len;
          expect(Math.hypot(P[t + 3] - P[t], P[t + 5] - P[t + 2])).toBeCloseTo(MOTORWAY_SHOULDER_M, 1);
          const mid = { x: (P[t + 3] + P[t + 9]) / 2, y: P[t + 4], z: (P[t + 5] + P[t + 11]) / 2 }; // under the white line: on the road
          if (corridor.onRoad!(mid)) area += len;
          const out = { x: P[t] + (P[t] - P[t + 3]) * 0.6, y: P[t + 1], z: P[t + 2] + (P[t + 2] - P[t + 5]) * 0.6 };
          if (corridor.onRoad!(out)) mouths += len;
        }
      }
    }
    console.log(`I-5 square: ${(long / 1000).toFixed(1)} km of shoulder, slowest chunk ${ms.toFixed(0)} ms`);
    expect(long).toBeGreaterThan(3000);
    expect(area / long).toBeGreaterThan(0.98);
    expect(mouths / long).toBeLessThan(0.03);
    const streets = [[0, 0], [-1, 0], [0, 1], [-1, -1], [0, -1], [-1, 1], [1, -2], [2, 3]].map((k) => k.join()).filter((k) => chunks.chunks.has(k)).map((k) => k.split(',').map(Number)).find(([x, z]) => Math.hypot(x, z) < 6 && !graph.edgesNear(x * S, z * S, (x + 1) * S, (z + 1) * S).some((e) => /^motorway|trunk_link/.test(e.highway)))!;
    expect(motorwayShoulders(graph, chunks.chunks.get(streets.join())!.lines)).toBeNull();
  }, 120_000);

  // Review PR #16 finding 7: South 188th Street and International Boulevard leave the city with a curb that looked like a shoulder.
  it('a strip with a curb looks like a sidewalk all along a road that crosses the city limit, and a level one like a shoulder', () => {
    const { enu, graph, corridor } = cityWorld(), chunks = partitionCorridorChunks(corridor), S = chunks.chunkSize, curbed = createCurbed(graph, enu);
    const p = enu.toLocal({ lat: 47.4365, lon: -122.296 }); // South 188th Street at International Boulevard
    let curb = 0, level = 0, wrong = 0, slow = 0;
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const c = chunks.chunks.get(`${Math.floor(p.x / S) + dx},${Math.floor(p.z / S) + dz}`);
      if (!c || c.roadIndices === undefined) continue;
      const t0 = performance.now(), { town, country } = splitStrip(graph, curbed, (q) => corridor.curbRise!(q), c.positions, c.indices.subarray(c.roadIndices));
      slow = Math.max(slow, performance.now() - t0);
      expect(town.length + country.length).toBe(c.indices.length - c.roadIndices);
      for (const [part, isTown] of [[town, true], [country, false]] as const) {
        for (let k = 0; k < part.length; k += 3) {
          const at = (m: number): number => (c.positions[part[k] * 3 + m] + c.positions[part[k + 1] * 3 + m] + c.positions[part[k + 2] * 3 + m]) / 3;
          const rise = corridor.curbRise!({ x: at(0), y: at(1), z: at(2) });
          if (rise > CURB_M * 0.9) { curb++; if (!isTown) wrong++; }
          if (!isTown) level++;
        }
      }
    }
    console.log(`${curb} triangles with a curb, ${level} shoulders, ${wrong} wrong; at most ${slow.toFixed(0)} ms per chunk`);
    expect(curb).toBeGreaterThan(100);
    expect(level).toBeGreaterThan(20);
    expect(wrong).toBe(0);
  }, 120_000);
});
