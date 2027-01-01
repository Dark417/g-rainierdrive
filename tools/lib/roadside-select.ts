// P10-F10-T6: pure selection and simplification of OSM guard rails (barrier=*) and land use (landuse=*, natural=*)
// along a route. No filesystem or network I/O, so unit tests run directly on small synthetic samples.
import { createEnu, type LatLon } from '../../src/engine/geo';
import type { PbfHandlers } from './pbf';

export type RoadsideBarrierKind = 'steel' | 'concrete';
export type LandKind = 'forest' | 'scrub' | 'open' | 'urban' | 'water';

export interface OsmBarrier {
  kind: RoadsideBarrierKind;
  /** Simplified [lat, lon] polyline (5 decimals, ~1.1 m precision). */
  pts: [number, number][];
}

export interface OsmLandArea {
  kind: LandKind;
  /** Simplified closed [lat, lon] ring without repeating the first corner (5 decimals). */
  ring: [number, number][];
}

export interface RoadsideJson {
  attribution: string;
  /** Corridor half-width (m) around `route` where OSM barriers replace `barrierRule`. */
  barrierCorridorM: number;
  /** Simplified route spine [lat, lon][] defining where OSM barriers are authoritative. */
  route: [number, number][];
  barriers: OsmBarrier[];
  land: OsmLandArea[];
}

export interface RoadsideWay {
  id: number;
  tags: Record<string, string>;
  /** [lat, lon] points along the way (closed ways have first == last). */
  pts: [number, number][];
}

export interface SelectRoadsideOptions {
  /** Max distance (m) from the route for an OSM barrier to be kept (default 45). */
  barrierDistM?: number;
  /** Max distance (m) from the route for an OSM land-use polygon to be kept (default 120). */
  landDistM?: number;
  /** Simplification tolerance (m) for barriers (default 1.0, well under 5 m). */
  barrierTolM?: number;
  /** Starting simplification tolerance (m) for land-use rings (default 6.0). */
  landTolM?: number;
  /** Starting minimum area (m²) for land-use polygons (default 1000). */
  minLandAreaM2?: number;
  /** Corridor half-width (m) recorded in the JSON for replacing `barrierRule` (default 45). */
  barrierCorridorM?: number;
  /** Hard UTF-8 byte ceiling (default 480_000, safely under 500 KB). */
  maxBytes?: number;
}

const BARRIER_TAGS = new Map<string, RoadsideBarrierKind>([
  ['guard_rail', 'steel'],
  ['cable_barrier', 'steel'],
  ['jersey_barrier', 'concrete'],
]);

const LANDUSE_TAGS = new Map<string, LandKind>([
  ['forest', 'forest'],
  ['orchard', 'scrub'],
  ['vineyard', 'scrub'],
  ['residential', 'urban'],
  ['commercial', 'urban'],
  ['retail', 'urban'],
  ['industrial', 'urban'],
  ['construction', 'urban'],
  ['brownfield', 'urban'],
  ['railway', 'urban'],
  ['quarry', 'urban'],
  ['farmland', 'open'],
  ['farmyard', 'open'],
  ['meadow', 'open'],
  ['grass', 'open'],
  ['cemetery', 'open'],
  ['recreation_ground', 'open'],
  ['basin', 'water'],
  ['reservoir', 'water'],
]);

const NATURAL_TAGS = new Map<string, LandKind>([
  ['wood', 'forest'],
  ['scrub', 'scrub'],
  ['heath', 'scrub'],
  ['water', 'water'],
  ['wetland', 'water'],
  ['grassland', 'open'],
  ['meadow', 'open'],
  ['bare_rock', 'open'],
  ['scree', 'open'],
  ['sand', 'open'],
]);

/** Maps OSM `barrier` tag to game barrier kind, or null if not a road guard rail / barrier. */
export function barrierKindOf(tags: Record<string, string>): RoadsideBarrierKind | null {
  return BARRIER_TAGS.get(tags.barrier) ?? null;
}

/** Maps OSM `landuse` / `natural` tags to coarse vegetation class, or null if unrelated. */
export function landKindOf(tags: Record<string, string>): LandKind | null {
  if (tags.landuse && LANDUSE_TAGS.has(tags.landuse)) return LANDUSE_TAGS.get(tags.landuse)!;
  if (tags.natural && NATURAL_TAGS.has(tags.natural)) return NATURAL_TAGS.get(tags.natural)!;
  return null;
}

type XZ = { x: number; z: number };

const round5 = (v: number): number => Math.round(v * 1e5) / 1e5;

/** Perpendicular distance (m) from point `p` to segment `a`–`b`. */
function segDist(p: XZ, a: XZ, b: XZ): number {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

const orient = (a: XZ, b: XZ, c: XZ): number => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);

const onSegment = (a: XZ, b: XZ, p: XZ): boolean =>
  p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x)
  && p.z >= Math.min(a.z, b.z) && p.z <= Math.max(a.z, b.z);

function segsIntersect(a: XZ, b: XZ, c: XZ, d: XZ): boolean {
  const o1 = orient(a, b, c), o2 = orient(a, b, d);
  const o3 = orient(c, d, a), o4 = orient(c, d, b);
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) return true;
  if (o1 === 0 && onSegment(a, b, c)) return true;
  if (o2 === 0 && onSegment(a, b, d)) return true;
  if (o3 === 0 && onSegment(c, d, a)) return true;
  if (o4 === 0 && onSegment(c, d, b)) return true;
  return false;
}

/** Shortest Euclidean distance (m) between 2D segments `a`–`b` and `c`–`d`. */
function segSegDist(a: XZ, b: XZ, c: XZ, d: XZ): number {
  if (segsIntersect(a, b, c, d)) return 0;
  return Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b));
}

/** Douglas-Peucker simplification returning kept indices of `xz`. */
function dpIndices(xz: readonly XZ[], tolM: number): number[] {
  const n = xz.length;
  if (n <= 2) return n === 2 ? [0, 1] : n === 1 ? [0] : [];
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length > 0) {
    const [lo, hi] = stack.pop()!;
    let bestD = -1, bestI = -1;
    for (let i = lo + 1; i < hi; i++) {
      const d = segDist(xz[i], xz[lo], xz[hi]);
      if (d > bestD) { bestD = d; bestI = i; }
    }
    if (bestD > tolM && bestI > lo) {
      keep[bestI] = 1;
      stack.push([lo, bestI], [bestI, hi]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(i);
  return out;
}

/** Deduplicates consecutive identical rounded [lat, lon] points. */
function dedup(pts: readonly [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (const [lat, lon] of pts) {
    const p: [number, number] = [round5(lat), round5(lon)];
    const prev = out[out.length - 1];
    if (!prev || prev[0] !== p[0] || prev[1] !== p[1]) out.push(p);
  }
  return out;
}

/** Simplifies an open [lat, lon] polyline within `tolM` metres and rounds to 5 decimals. */
export function simplifyPolyline(pts: readonly [number, number][], tolM: number): [number, number][] {
  if (pts.length < 2) return dedup(pts);
  const enu = createEnu({ lat: pts[0][0], lon: pts[0][1] });
  const xz = pts.map(([lat, lon]) => enu.toLocal({ lat, lon }));
  const keep = dpIndices(xz, tolM);
  return dedup(keep.map((i) => pts[i]));
}

/** Area (m²) of a closed or open [lat, lon] polygon ring. */
export function ringAreaM2(ring: readonly [number, number][]): number {
  if (ring.length < 3) return 0;
  const enu = createEnu({ lat: ring[0][0], lon: ring[0][1] });
  const p = ring.map(([lat, lon]) => enu.toLocal({ lat, lon }));
  let sum = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) sum += p[j].x * p[i].z - p[i].x * p[j].z;
  return Math.abs(sum) / 2;
}

/** Simplifies a closed [lat, lon] ring (without repeating the first corner) within `tolM` metres. */
export function simplifyRing(ring: readonly [number, number][], tolM: number): [number, number][] {
  const open = dedup(ring);
  if (open.length > 1 && open[0][0] === open[open.length - 1][0] && open[0][1] === open[open.length - 1][1]) open.pop();
  if (open.length < 3) return [];
  const enu = createEnu({ lat: open[0][0], lon: open[0][1] });
  const xz = open.map(([lat, lon]) => enu.toLocal({ lat, lon }));
  // Split ring at the pair of vertices farthest from vertex 0 so DP preserves both halves of the loop.
  let far = 1, farD = -1;
  for (let i = 1; i < xz.length; i++) {
    const d = Math.hypot(xz[i].x - xz[0].x, xz[i].z - xz[0].z);
    if (d > farD) { farD = d; far = i; }
  }
  const a = dpIndices(xz.slice(0, far + 1), tolM);
  const b = dpIndices([...xz.slice(far), xz[0]], tolM).slice(1, -1).map((i) => far + i);
  const out = dedup([...a, ...b].map((i) => open[i]));
  if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  return out.length >= 3 ? out : [];
}

/** Length (m) of a [lat, lon] polyline. */
export function polylineLengthM(pts: readonly [number, number][]): number {
  if (pts.length < 2) return 0;
  const enu = createEnu({ lat: pts[0][0], lon: pts[0][1] });
  const xz = pts.map(([lat, lon]) => enu.toLocal({ lat, lon }));
  let len = 0;
  for (let i = 1; i < xz.length; i++) len += Math.hypot(xz[i].x - xz[i - 1].x, xz[i].z - xz[i - 1].z);
  return len;
}

/** Point-in-polygon ray cast in local XZ. */
function pointInRing(ring: readonly XZ[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) odd = !odd;
  }
  return odd;
}

/** Builds a 500 m spatial grid of route segments for fast distance queries. */
function createRouteGrid(routeXz: readonly XZ[], cellM = 500) {
  const cells = new Map<string, number[]>();
  for (let i = 1; i < routeXz.length; i++) {
    const a = routeXz[i - 1], b = routeXz[i];
    const x0 = Math.floor(Math.min(a.x, b.x) / cellM) - 1, x1 = Math.floor(Math.max(a.x, b.x) / cellM) + 1;
    const z0 = Math.floor(Math.min(a.z, b.z) / cellM) - 1, z1 = Math.floor(Math.max(a.z, b.z) / cellM) + 1;
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = `${cx},${cz}`;
        let list = cells.get(k);
        if (!list) cells.set(k, (list = []));
        list.push(i);
      }
    }
  }
  const distToRoute = (p: XZ): number => {
    const list = cells.get(`${Math.floor(p.x / cellM)},${Math.floor(p.z / cellM)}`);
    if (!list) return Infinity;
    let best = Infinity;
    for (const i of list) {
      const d = segDist(p, routeXz[i - 1], routeXz[i]);
      if (d < best) best = d;
    }
    return best;
  };
  const segDistToRoute = (a: XZ, b: XZ, maxDistM = 0): number => {
    const x0 = Math.floor((Math.min(a.x, b.x) - maxDistM) / cellM);
    const x1 = Math.floor((Math.max(a.x, b.x) + maxDistM) / cellM);
    const z0 = Math.floor((Math.min(a.z, b.z) - maxDistM) / cellM);
    const z1 = Math.floor((Math.max(a.z, b.z) + maxDistM) / cellM);
    const seen = new Set<number>();
    let best = Infinity;
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const list = cells.get(`${cx},${cz}`);
        if (!list) continue;
        for (const i of list) {
          if (seen.has(i)) continue;
          seen.add(i);
          const d = segSegDist(a, b, routeXz[i - 1], routeXz[i]);
          if (d < best) {
            best = d;
            if (best === 0) return 0;
          }
        }
      }
    }
    return best;
  };
  const routePtsInBox = (minX: number, maxX: number, minZ: number, maxZ: number): XZ[] => {
    const out: XZ[] = [];
    const seen = new Set<number>();
    const x0 = Math.floor(minX / cellM), x1 = Math.floor(maxX / cellM);
    const z0 = Math.floor(minZ / cellM), z1 = Math.floor(maxZ / cellM);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const list = cells.get(`${cx},${cz}`);
        if (!list) continue;
        for (const i of list) {
          if (seen.has(i)) continue;
          seen.add(i);
          const p = routeXz[i];
          if (p.x >= minX && p.x <= maxX && p.z >= minZ && p.z <= maxZ) out.push(p);
        }
      }
    }
    return out;
  };
  return { distToRoute, segDistToRoute, routePtsInBox };
}

/**
 * Selects OSM barriers and land-use polygons along `route`, simplifies them, and enforces `maxBytes` (UTF-8) by
 * progressively tightening land-use simplification and minimum polygon area when needed. Barriers keep full accuracy.
 */
export function selectRoadside(ways: Iterable<RoadsideWay>, route: readonly LatLon[], opts: SelectRoadsideOptions = {}): RoadsideJson {
  if (route.length < 2) throw new Error('selectRoadside: route must have at least 2 points');
  const barrierDistM = opts.barrierDistM ?? 45;
  const landDistM = opts.landDistM ?? 120;
  const barrierTolM = opts.barrierTolM ?? 1.0;
  const baseLandTolM = opts.landTolM ?? 6.0;
  const baseMinArea = opts.minLandAreaM2 ?? 1000;
  const barrierCorridorM = opts.barrierCorridorM ?? 45;
  const maxBytes = opts.maxBytes ?? 480_000;

  const enu = createEnu(route[0]);
  const routeXz = route.map((p) => enu.toLocal(p));
  const grid = createRouteGrid(routeXz);
  const routeSpine = simplifyPolyline(route.map((p): [number, number] => [p.lat, p.lon]), 15);

  const barriers: { id: number; kind: RoadsideBarrierKind; pts: [number, number][] }[] = [];
  const rawLand: { id: number; kind: LandKind; pts: [number, number][]; area: number }[] = [];

  for (const w of ways) {
    const bKind = barrierKindOf(w.tags);
    if (bKind && w.pts.length >= 2) {
      const xz = w.pts.map(([lat, lon]) => enu.toLocal({ lat, lon }));
      let near = false;
      for (let i = 1; i < xz.length; i++) {
        if (grid.segDistToRoute(xz[i - 1], xz[i], barrierDistM) <= barrierDistM) { near = true; break; }
      }
      if (!near) continue;
      const simp = simplifyPolyline(w.pts, barrierTolM);
      if (simp.length >= 2 && polylineLengthM(simp) >= 2) barriers.push({ id: w.id, kind: bKind, pts: simp });
      continue;
    }
    const lKind = landKindOf(w.tags);
    if (lKind && w.pts.length >= 4) {
      const first = w.pts[0], last = w.pts[w.pts.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) continue;
      const xz = w.pts.map(([lat, lon]) => enu.toLocal({ lat, lon }));
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      let near = false;
      for (const p of xz) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
        if (!near && grid.distToRoute(p) <= landDistM) near = true;
      }
      if (!near) {
        // Large forest/water polygon whose boundary vertices are far away may still enclose the route.
        const insidePts = grid.routePtsInBox(minX - landDistM, maxX + landDistM, minZ - landDistM, maxZ + landDistM);
        for (const rp of insidePts) {
          if (pointInRing(xz, rp.x, rp.z)) { near = true; break; }
        }
      }
      if (!near) continue;
      const area = ringAreaM2(w.pts);
      if (area >= baseMinArea) rawLand.push({ id: w.id, kind: lKind, pts: w.pts, area });
    }
  }

  barriers.sort((a, b) => a.id - b.id);
  rawLand.sort((a, b) => b.area - a.area || a.id - b.id);

  const outBarriers: OsmBarrier[] = barriers.map(({ kind, pts }) => ({ kind, pts }));
  const build = (tolM: number, minArea: number): RoadsideJson => {
    const land: OsmLandArea[] = [];
    for (const item of rawLand) {
      if (item.area < minArea) continue;
      const ring = simplifyRing(item.pts, tolM);
      if (ring.length >= 3) land.push({ kind: item.kind, ring });
    }
    return {
      attribution: '© OpenStreetMap contributors (ODbL)',
      barrierCorridorM,
      route: routeSpine,
      barriers: outBarriers,
      land,
    };
  };

  const steps: [number, number][] = [
    [baseLandTolM, baseMinArea],
    [10, Math.max(baseMinArea, 2_500)],
    [16, Math.max(baseMinArea, 5_000)],
    [24, Math.max(baseMinArea, 10_000)],
    [35, Math.max(baseMinArea, 25_000)],
    [50, Math.max(baseMinArea, 50_000)],
  ];
  let result = build(steps[0][0], steps[0][1]);
  for (const [tolM, minArea] of steps) {
    result = build(tolM, minArea);
    if (Buffer.byteLength(serializeRoadside(result), 'utf8') <= maxBytes) return result;
  }
  return result;
}

function serializeRoadside(data: RoadsideJson): string {
  const bLines = data.barriers.map((b) => `    ${JSON.stringify(b)}`).join(',\n');
  const lLines = data.land.map((l) => `    ${JSON.stringify(l)}`).join(',\n');
  return [
    '{',
    `  "attribution": ${JSON.stringify(data.attribution)},`,
    `  "barrierCorridorM": ${data.barrierCorridorM},`,
    `  "route": ${JSON.stringify(data.route)},`,
    `  "barriers": [\n${bLines}\n  ],`,
    `  "land": [\n${lLines}\n  ]`,
    '}\n',
  ].join('\n');
}

/** Serializes `data/roadside.json`, throwing if UTF-8 size exceeds `maxBytes`. */
export function roadsideJson(data: RoadsideJson, maxBytes: number): string {
  const text = serializeRoadside(data);
  const bytes = Buffer.byteLength(text, 'utf8');
  if (bytes > maxBytes) throw new Error(`data/roadside.json would be ${bytes} bytes, over ${maxBytes}`);
  return text;
}

/**
 * Reads candidate barrier and land-use ways near `route` from PBF scan function(s) in a single pass per extract
 * (nodes precede ways in OSM PBF files). Nodes are pre-filtered to a padded bounding box around `route`.
 */
export function readRoadsideWays(
  scans: ((h: PbfHandlers, opts?: { nodesOnly?: boolean }) => unknown)[],
  route: readonly LatLon[],
  padDeg = 0.12,
): RoadsideWay[] {
  let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
  for (const p of route) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
  }
  minLat -= padDeg; maxLat += padDeg; minLon -= padDeg; maxLon += padDeg;

  const enu = createEnu(route[0]);
  const CELL = 2000; // keep nodes within ~8 km of the route to hold large enclosing forest polygons without full-state RAM
  const nearCells = new Set<string>();
  for (const p of route) {
    const q = enu.toLocal(p);
    const cx = Math.floor(q.x / CELL), cz = Math.floor(q.z / CELL);
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) nearCells.add(`${cx + dx},${cz + dz}`);
  }

  const out: RoadsideWay[] = [];
  const seen = new Set<number>();
  for (const scan of scans) {
    const nodes = new Map<number, [number, number]>();
    scan({
      node(id, lat, lon) {
        if (lat < minLat || lat > maxLat || lon < minLon || lon > maxLon) return;
        const q = enu.toLocal({ lat, lon });
        if (nearCells.has(`${Math.floor(q.x / CELL)},${Math.floor(q.z / CELL)}`)) nodes.set(id, [lat, lon]);
      },
      way(id, refs, tag) {
        if (seen.has(id)) return;
        const b = tag('barrier');
        const lu = b ? undefined : tag('landuse');
        const nat = b || lu ? undefined : tag('natural');
        const tags: Record<string, string> = {};
        if (b !== undefined) tags.barrier = b;
        if (lu !== undefined) tags.landuse = lu;
        if (nat !== undefined) tags.natural = nat;
        const isBarrier = barrierKindOf(tags) !== null;
        const isLand = !isBarrier && landKindOf(tags) !== null;
        if (!isBarrier && !isLand) return;
        const r = refs();
        if (isBarrier && r.length < 2) return;
        if (isLand && (r.length < 4 || r[0] !== r[r.length - 1])) return;
        const pts: [number, number][] = [];
        for (const n of r) {
          const ll = nodes.get(n);
          if (!ll) return;
          pts.push(ll);
        }
        seen.add(id);
        out.push({ id, tags, pts });
      },
    });
  }
  return out;
}
