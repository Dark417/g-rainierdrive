// P15-F1-T4: `motorwayShoulders` asks for the roads once a chunk and `splitStrip` makes no string or array per
// triangle. Both must give what the plain versions of before give (kept below, one `edgesNear` per line), bit for
// bit, on chunks with motorways and on chunks where town and country meet.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../src/engine/sim';
import { partitionCorridorChunks, type RoadEdge, type RoadGraph } from '../../src/engine/world';
import { TELEPORTS, cityWorld } from '../../src/games/rainier-drive';
import { MOTORWAY_SHOULDER_M, SIDEWALK, SIDEWALK_M, createCurbed, motorwayShoulders, splitStrip } from '../../src/games/rainier-drive/sidewalk';

const UNDER_LINE = 0.02;
const hasShoulder = (e: RoadEdge): boolean => /^motorway/.test(e.highway) || e.highway === 'trunk_link';
let halfWidest = 0;

/** As on claude/p15-f1-stalls before P15-F1-T4. */
function splitStripPlain(graph: RoadGraph, curbed: (e: RoadEdge) => boolean, rise: (p: Vec3) => number, P: Float32Array, indices: Uint32Array): { town: Uint32Array; country: Uint32Array } {
  const none = new Uint32Array(0), known = new Map<number, boolean>();
  const soft = (e: RoadEdge): boolean => !SIDEWALK.hard!(e);
  const rule = (e: RoadEdge): boolean => {
    let c = known.get(e.id);
    if (c === undefined) known.set(e.id, (c = curbed(e)));
    return c;
  };
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const i of indices) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]); }
  const reach = halfWidest + SIDEWALK_M;
  const kinds = new Set(graph.edgesNear(x0 - reach, z0 - reach, x1 + reach, z1 + reach).filter(soft).map(rule));
  if (kinds.size < 2) return kinds.has(false) ? { town: none, country: indices } : { town: indices, country: none };
  // the roads around, once per square of 50 m; most squares have only one kind
  const CELL = 50, cells = new Map<string, { roads: RoadEdge[]; only: boolean | null }>();
  const around = (x: number, z: number): { roads: RoadEdge[]; only: boolean | null } => {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), key = `${cx},${cz}`;
    let cell = cells.get(key);
    if (!cell) {
      const roads = graph.edgesNear(cx * CELL - 8, cz * CELL - 8, (cx + 1) * CELL + 8, (cz + 1) * CELL + 8).filter(soft), k = new Set(roads.map(rule));
      cells.set(key, (cell = { roads, only: k.size === 1 ? k.has(true) : null }));
    }
    return cell;
  };
  const town: number[] = [], country: number[] = [];
  for (let k = 0; k < indices.length; k += 3) {
    const [a, b, c] = indices.subarray(k, k + 3), x = (P[a * 3] + P[b * 3] + P[c * 3]) / 3, z = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3;
    const { roads, only } = around(x, z);
    let best = Infinity, isTown = only ?? rise({ x, y: (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, z }) > 0;
    if (only === null && !isTown) for (const e of roads) {
      for (let i = 1; i < e.points.length; i++) {
        const p = e.points[i - 1], q = e.points[i], ux = q.x - p.x, uz = q.z - p.z, l2 = ux * ux + uz * uz;
        const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - p.x) * ux + (z - p.z) * uz) / l2));
        const d = Math.hypot(x - p.x - t * ux, z - p.z - t * uz) - e.width / 2; // from the road's edge
        if (d < best) { best = d; isTown = rule(e); }
      }
    }
    (isTown ? town : country).push(a, b, c);
  }
  return { town: new Uint32Array(town), country: new Uint32Array(country) };
}

/** As on claude/p15-f1-stalls before P15-F1-T4. */
function motorwayShouldersPlain(graph: RoadGraph, lines: Float32Array): { positions: Float32Array; indices: Uint32Array; lines: Float32Array } | null {
  const own: number[] = [], inward = new Map<string, { x: number; z: number }>();
  const key = (k: number): string => `${Math.round(lines[k] * 20)},${Math.round(lines[k + 1] * 5)},${Math.round(lines[k + 2] * 20)}`;
  const reach = halfWidest + 1;
  for (let k = 0; k < lines.length; k += 6) {
    const x = (lines[k] + lines[k + 3]) / 2, y = (lines[k + 1] + lines[k + 4]) / 2, z = (lines[k + 2] + lines[k + 5]) / 2;
    for (const e of graph.edgesNear(x - reach, z - reach, x + reach, z + reach)) {
      if (!hasShoulder(e)) continue;
      let best = Infinity, dx = 0, dz = 0;
      for (let i = 1; i < e.points.length; i++) {
        const a = e.points[i - 1], b = e.points[i], ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz;
        const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / l2));
        const qx = a.x + t * ux - x, qz = a.z + t * uz - z, d = Math.hypot(qx, qz);
        if (d < best && Math.abs(a.y + t * (b.y - a.y) - y) < 2) { best = d; dx = qx / d; dz = qz / d; }
      }
      // the line along this road's own edge, not the end wall of a side road
      const L = Math.hypot(lines[k + 3] - lines[k], lines[k + 5] - lines[k + 2]);
      if (Math.abs(best - e.width / 2) > 0.3 || L === 0 || Math.abs((lines[k + 3] - lines[k]) * dx + (lines[k + 5] - lines[k + 2]) * dz) > 0.5 * L) continue;
      own.push(k);
      for (const v of [k, k + 3]) {
        const n = inward.get(key(v));
        if (n) { n.x += dx; n.z += dz; } else inward.set(key(v), { x: dx, z: dz });
      }
      break;
    }
  }
  if (own.length === 0) return null;
  const out = lines.slice(), positions: number[] = [], indices: number[] = [];
  for (const k of own) {
    const base = positions.length / 3;
    for (const v of [k, k + 3]) {
      const n = inward.get(key(v))!, l = Math.hypot(n.x, n.z) || 1;
      out[v] = lines[v] + (n.x / l) * MOTORWAY_SHOULDER_M;
      out[v + 2] = lines[v + 2] + (n.z / l) * MOTORWAY_SHOULDER_M;
      const y = lines[v + 1] - UNDER_LINE;
      positions.push(lines[v], y, lines[v + 2], out[v], y, out[v + 2]);
    }
    indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices), lines: out };
}


describe('sidewalk.ts after P15-F1-T4 gives what it gave before', () => {
  const { graph, corridor, enu } = cityWorld();
  halfWidest = graph.edges.reduce((m, e) => Math.max(m, e.width), 0) / 2;
  const index = partitionCorridorChunks(corridor);
  const chunk = (place: keyof typeof TELEPORTS, dx: number, dz: number) => {
    const p = enu.toLocal(TELEPORTS[place]);
    const c = index.chunks.get(`${Math.floor(p.x / index.chunkSize) + dx},${Math.floor(p.z / index.chunkSize) + dz}`);
    if (!c) throw new Error(`no chunk ${dx}, ${dz} from ${place}`);
    return c;
  };

  it('motorway shoulders: the same strips and lines on chunks with motorways, ramps and none', () => {
    let withShoulder = 0;
    for (const [place, dx, dz] of [['spaceNeedle', 1, 1], ['spaceNeedle', 1, -1], ['spaceNeedle', 0, 0], ['seatac', 0, 0], ['i5', 0, 0]] as const) {
      const c = chunk(place, dx, dz);
      const now = motorwayShoulders(graph, c.lines), then = motorwayShouldersPlain(graph, c.lines);
      expect(now === null).toBe(then === null);
      if (!now || !then) continue;
      withShoulder++;
      expect(then.indices.length).toBeGreaterThan(100);
      expect(now.positions).toEqual(then.positions);
      expect(now.indices).toEqual(then.indices);
      expect(now.lines).toEqual(then.lines);
    }
    expect(withShoulder).toBeGreaterThanOrEqual(4);
    expect(motorwayShoulders(graph, new Float32Array(0))).toBeNull();
  }, 300_000);

  it('the strip: the same triangles are sidewalk and shoulder where town and country meet', () => {
    const curbed = createCurbed(graph, enu);
    const rise = (p: Vec3): number => corridor.curbRise?.(p) ?? 0;
    let mixed = 0;
    for (const [place, dx, dz] of [['spaceNeedle', 1, -1], ['spaceNeedle', 1, 3], ['seatac', 3, -1], ['mtBaker', 0, 0], ['spaceNeedle', 0, 0]] as const) {
      const c = chunk(place, dx, dz);
      const strip = c.indices.subarray(c.roadIndices ?? c.indices.length);
      expect(strip.length).toBeGreaterThan(0);
      const now = splitStrip(graph, curbed, rise, c.positions, strip), then = splitStripPlain(graph, curbed, rise, c.positions, strip);
      expect(now.town).toEqual(then.town);
      expect(now.country).toEqual(then.country);
      if (then.town.length > 0 && then.country.length > 0) mixed++;
    }
    expect(mixed).toBeGreaterThanOrEqual(3);
  }, 300_000);
});
