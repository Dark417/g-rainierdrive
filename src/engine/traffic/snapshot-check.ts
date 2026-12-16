// Full shape check of a traffic snapshot before anything is restored (review PR12 round 3 finding 2): every field that
// `restore()` copies or the simulation later reads, for every car and pedestrian. Returns the first problem, or null.

const num = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v);
const idx = (v: unknown, n: number): boolean => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;
const sign = (v: unknown): boolean => v === 1 || v === -1;
const vec = (v: unknown): boolean => {
  const p = v as { x?: unknown; y?: unknown; z?: unknown } | null;
  return !!p && typeof p === 'object' && num(p.x) && num(p.y) && num(p.z);
};
const head = (o: unknown, list: string): boolean => {
  const s = o as Record<string, unknown> | null;
  return !!s && typeof s === 'object' && num(s.rng) && num(s.nextId) && num(s.spawnCooldown) && Array.isArray(s[list]);
};
type Rec = Record<string, unknown>;
/** Like `Array.every`, but a hole counts as `undefined` (review PR12 round 4 finding 3: `every` skips holes). */
const all = (a: unknown[], ok: (v: unknown) => boolean): boolean => {
  for (let i = 0; i < a.length; i++) if (!ok(a[i])) return false;
  return true;
};

const BODIES = new Set(['sedan', 'suv', 'wagon', 'pickup', 'motorcycle']);

/** Checks a `VehicleTrafficSnapshot` against a graph with `edgeCount` edges. */
export function checkVehicleSnapshot(s: unknown, edgeCount: number): string | null {
  if (!head(s, 'cars')) return 'vehicles must have finite rng, nextId, spawnCooldown and a cars array';
  const cars = (s as Rec).cars as unknown[];
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i] as Rec | null;
    const bad = (what: string) => `vehicles.cars[${i}]: ${what}`;
    if (!c || typeof c !== 'object') return bad('not an object');
    if (!num(c.id) || !idx(c.edgeId, edgeCount) || !sign(c.dir) || !num(c.lane)) return bad('id, edgeId, dir or lane');
    if (!vec(c.position) || !num(c.heading) || !num(c.speed) || !num(c.color)) return bad('position, heading, speed or color');
    if (typeof c.modelId !== 'string' || !BODIES.has(c.body as string)) return bad('modelId or body');
    const vs = c.visualSize as unknown[];
    if (!Array.isArray(vs) || vs.length !== 3 || !all(vs, num)) return bad('visualSize');
    if (!num(c.s) || !num(c.cruise) || !num(c.offset) || !num(c.blockedSec)) return bad('s, cruise, offset or blockedSec');
    if (c.aside !== undefined && !num(c.aside)) return bad('aside');
    if (!Array.isArray(c.plan) || !all(c.plan as unknown[], (l) => !!l && idx((l as Rec).edgeId, edgeCount) && sign((l as Rec).dir))) return bad('plan');
    const dp = c.drawPose as Rec | undefined | null;
    if (dp !== undefined && (!dp || !vec(dp.position) || !num(dp.heading))) return bad('drawPose');
    const t = c.turn as Rec | undefined | null;
    if (t !== undefined && t !== null && !(num(t.x) && num(t.y) && num(t.z) && num(t.h))) return bad('turn');
  }
  return null;
}

/** Checks a `PedestrianTrafficSnapshot` against `geomCount` sidewalk edges. */
export function checkPedestrianSnapshot(s: unknown, geomCount: number): string | null {
  if (!head(s, 'peds')) return 'pedestrians must have finite rng, nextId, spawnCooldown and a peds array';
  const peds = (s as Rec).peds as unknown[];
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i] as Rec | null;
    const bad = (what: string) => `pedestrians.peds[${i}]: ${what}`;
    if (!p || typeof p !== 'object') return bad('not an object');
    if (!num(p.id) || !num(p.edgeId) || !idx(p.geomIdx, geomCount)) return bad('id, edgeId or geomIdx');
    if (!vec(p.position) || !num(p.heading) || !num(p.speed) || !num(p.color)) return bad('position, heading, speed or color');
    if (!num(p.s) || !sign(p.dir) || !sign(p.side)) return bad('s, dir or side');
    if (p.aside !== undefined && !num(p.aside)) return bad('aside');
  }
  return null;
}

/** Checks the optional `TrafficColliderSnapshot` (absent = no history). */
export function checkColliderSnapshot(s: unknown): string | null {
  if (s === undefined) return null;
  const c = s as Rec | null;
  if (!c || typeof c !== 'object' || !Array.isArray(c.ghosts) || !all(c.ghosts, num)) return 'colliders.ghosts must be car ids';
  if (!Array.isArray(c.lastRel) || !all(c.lastRel, (r) => !!r && num((r as Rec).id) && num((r as Rec).x) && num((r as Rec).z))) {
    return 'colliders.lastRel must be {id, x, z} entries';
  }
  return null;
}
