// Picks the off-road areas (P10-F1, card C2 = B) from closed OSM ways: parking lots and squares inside the fine zones,
// and one area at each hand-listed viewpoint. No network, no files, so it is tested without the extracts.
import { createEnu } from '../../src/engine/geo';
import type { PbfHandlers } from './pbf';

export type AreaKind = 'parking' | 'square' | 'viewpoint';
export interface ClosedWay { id: number; tags: Record<string, string>; ring: [number, number][] }
export interface Viewpoint { name: string; lat: number; lon: number }
export interface OffRoadArea {
  /** OSM way id. */
  id: number;
  name: string;
  kind: AreaKind;
  /** Fine zone id, or `viewpoint`. */
  zone: string;
  /** [lat, lon] corners, not closed; a simple polygon. */
  ring: [number, number][];
}

export const VIEWPOINTS: Viewpoint[] = [
  { name: 'Kerry Park', lat: 47.6295, lon: -122.36 },
  { name: 'Crater Lake Rim Village', lat: 42.9102, lon: -122.1441 },
  { name: 'Vista House', lat: 45.5396, lon: -122.2444 },
];
export const VIEWPOINT_M = 300;
const MIN_M2 = 400; // smaller lots are a few bays: nothing to drive on
const SIMPLIFY_M = 0.5;
const COVERED = new Set(['multi-storey', 'underground', 'rooftop', 'carports', 'sheds', 'garage_boxes', 'street_side', 'lane']);

type XZ = { x: number; z: number };
const toXz = (ring: [number, number][]): XZ[] => {
  const enu = createEnu({ lat: ring[0][0], lon: ring[0][1] });
  return ring.map(([lat, lon]) => enu.toLocal({ lat, lon }));
};

export function areaM2(ring: [number, number][]): number {
  const p = toXz(ring);
  let sum = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) sum += p[j].x * p[i].z - p[i].x * p[j].z;
  return Math.abs(sum) / 2;
}

/** Metres from a point to the nearest edge of the ring; 0 inside it. */
export function distanceM(ring: [number, number][], lat: number, lon: number): number {
  const enu = createEnu({ lat, lon });
  const p = ring.map(([a, o]) => enu.toLocal({ lat: a, lon: o }));
  let inside = false;
  let best = Infinity;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[j], b = p[i];
    if (a.z > 0 !== b.z > 0 && 0 < ((b.x - a.x) * -a.z) / (b.z - a.z) + a.x) inside = !inside;
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, -(a.x * dx + a.z * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(a.x + t * dx, a.z + t * dz));
  }
  return inside ? 0 : best;
}

/** No two edges cross or touch except neighbours at their shared corner. */
export function isSimple(ring: [number, number][]): boolean {
  const p = toXz(ring);
  const n = p.length;
  if (n < 3) return false;
  const side = (a: XZ, b: XZ, c: XZ): number => Math.sign((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x));
  const on = (a: XZ, b: XZ, c: XZ): boolean =>
    side(a, b, c) === 0 && Math.min(a.x, b.x) <= c.x && c.x <= Math.max(a.x, b.x) && Math.min(a.z, b.z) <= c.z && c.z <= Math.max(a.z, b.z);
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n];
    for (let k = i + 2; k < n; k++) {
      if (i === 0 && k === n - 1) continue;
      const c = p[k], d = p[(k + 1) % n];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return false;
      if (on(a, b, c) || on(a, b, d) || on(c, d, a) || on(c, d, b)) return false;
    }
  }
  return true;
}

/** Opens the ring, rounds to 1e-6 degrees (0.1 m), and drops corners that lie within SIMPLIFY_M of their neighbours' line. */
function clean(ring: [number, number][]): [number, number][] {
  const round = (v: number): number => Math.round(v * 1e6) / 1e6;
  const out: [number, number][] = [];
  for (const [lat, lon] of ring) {
    const p: [number, number] = [round(lat), round(lon)];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  for (let i = 0; i < out.length && out.length > 3;) {
    const [a, b, c] = [out[(i + out.length - 1) % out.length], out[i], out[(i + 1) % out.length]];
    if (distanceM([a, c], b[0], b[1]) < SIMPLIFY_M) out.splice(i, 1);
    else i++;
  }
  return out;
}

const kindOf = (t: Record<string, string>): AreaKind | null => {
  if (t.amenity === 'parking') return COVERED.has(t.parking) || (t.layer !== undefined && Number(t.layer) < 0) ? null : 'parking';
  if (t.place === 'square') return 'square';
  if (t.tourism === 'viewpoint') return 'viewpoint';
  return null;
};

/** Could this way matter at all? Lets the reader skip the rest early. A park counts only at a viewpoint of its name. */
export const isCandidate = (t: Record<string, string>): boolean => kindOf(t) !== null || VIEWPOINTS.some((v) => v.name === t.name);

const TAGS = ['name', 'amenity', 'parking', 'place', 'tourism', 'layer'];

/**
 * The closed candidate ways whose bounding box touches one of `boxes` ([S, W, N, E]), each with all its corners, also
 * those outside the boxes (review PR15 round 2 finding 4). `scans` = one per extract, `scanPbf` bound to its file.
 * Reads each twice: the ways first, to know which nodes they need.
 */
export function readAreaWays(scans: ((h: PbfHandlers, opts?: { nodesOnly?: boolean }) => unknown)[], boxes: [number, number, number, number][]): ClosedWay[] {
  const found = new Map<number, { tags: Record<string, string>; refs: number[] }>();
  for (const scan of scans) {
    scan({
      way(id, refs, tag) {
        const tags: Record<string, string> = {};
        for (const k of TAGS) { const v = tag(k); if (v !== undefined) tags[k] = v; }
        if (!isCandidate(tags)) return;
        const r = refs();
        if (r.length >= 4 && r[0] === r[r.length - 1]) found.set(id, { tags, refs: r });
      },
    });
  }
  const nodes = new Map<number, [number, number] | null>();
  for (const w of found.values()) for (const n of w.refs) nodes.set(n, null);
  for (const scan of scans) scan({ node(id, lat, lon) { if (nodes.has(id)) nodes.set(id, [lat, lon]); } }, { nodesOnly: true });
  const out: ClosedWay[] = [];
  for (const [id, { tags, refs }] of found) {
    const ring = refs.map((n) => nodes.get(n));
    if (!ring.every((p): p is [number, number] => !!p)) continue;
    const lats = ring.map((p) => p[0]), lons = ring.map((p) => p[1]);
    const S = Math.min(...lats), W = Math.min(...lons), N = Math.max(...lats), E = Math.max(...lons);
    if (boxes.some(([s, w, n, e]) => S <= n && N >= s && W <= e && E >= w)) out.push({ id, tags, ring });
  }
  return out;
}

/**
 * `zones` = fine zones as [S, W, N, E]. A zone area lies wholly inside its zone. At a viewpoint: the way of its name
 * within VIEWPOINT_M, else the nearest parking lot, square or viewpoint. Throws with the list of viewpoints left empty.
 */
export function selectAreas(ways: Iterable<ClosedWay>, zones: Record<string, [number, number, number, number]>, viewpoints = VIEWPOINTS): OffRoadArea[] {
  const out: OffRoadArea[] = [];
  const best = new Map<string, { area: OffRoadArea; rank: number }>();
  for (const w of ways) {
    const kind = kindOf(w.tags);
    const named = viewpoints.some((v) => v.name === w.tags.name);
    if (!kind && !named) continue;
    const ring = clean(w.ring);
    if (ring.length < 3 || !isSimple(ring) || areaM2(ring) < MIN_M2) continue;
    for (const v of viewpoints) {
      const d = distanceM(ring, v.lat, v.lon);
      if (d > VIEWPOINT_M || (!kind && w.tags.name !== v.name)) continue;
      const rank = w.tags.name === v.name ? d - VIEWPOINT_M : d; // any way of that name comes before any other
      const old = best.get(v.name);
      if (!old || rank < old.rank || (rank === old.rank && w.id < old.area.id)) best.set(v.name, { area: { id: w.id, name: v.name, kind: 'viewpoint', zone: 'viewpoint', ring }, rank });
    }
    if (!kind) continue;
    for (const [zone, [s, west, n, e]] of Object.entries(zones)) {
      if (!ring.every(([lat, lon]) => lat >= s && lat <= n && lon >= west && lon <= e)) continue;
      out.push({ id: w.id, name: w.tags.name ?? `${kind === 'parking' ? 'Parking' : kind === 'square' ? 'Square' : 'Viewpoint'} ${w.id}`, kind, zone, ring });
      break;
    }
  }
  const missing = viewpoints.filter((v) => !best.has(v.name));
  if (missing.length) throw new Error(`no area within ${VIEWPOINT_M} m of: ${missing.map((v) => v.name).join(', ')}`);
  const chosen = new Set([...best.values()].map((b) => b.area.id));
  return [...[...best.values()].map((b) => b.area), ...out.filter((a) => !chosen.has(a.id))].sort((a, b) => a.zone.localeCompare(b.zone) || a.id - b.id);
}

/** The text of data/areas.json. Throws when the file would be over `maxBytes`, counted as it is written (UTF-8, review P10 round 1 finding 8). */
export function areasJson(areas: OffRoadArea[], maxBytes: number): string {
  const text = `{\n  "attribution": "© OpenStreetMap contributors (ODbL)",\n  "areas": [\n${areas.map((a) => `    ${JSON.stringify(a)}`).join(',\n')}\n  ]\n}\n`;
  const bytes = Buffer.byteLength(text, 'utf8');
  if (bytes > maxBytes) throw new Error(`data/areas.json would be ${bytes} bytes, over ${maxBytes}`);
  return text;
}
