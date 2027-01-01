// P13-F2-T1: street trees. Rows of round city trees behind the sidewalk's wall of town streets, placed by rule from the
// road graph (there is no tree data): the same street gets the same trees in every run. Drawn by the tree layer.
import { BoxGeometry, BufferGeometry, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { createRng } from '../core';
import type { Vec3 } from '../sim';
import type { RoadEdge, RoadGraph } from '../world';
import type { LampFinder } from './street-lamps';
import type { Tree, TreeFinder, TreeKind } from './trees';

/** The three kinds of city tree (trees.ts draws them). */
export const STREET_TREE_KINDS: readonly TreeKind[] = ['maple', 'oak', 'cherry'];

export interface StreetTreeOptions {
  /** Whether `e` is a town street with a sidewalk: only those get trees. */
  street(e: RoadEdge): boolean;
  /** Places of road signs: no tree stands within SIGN_CLEAR m of one, so none hides it. */
  signs?: readonly { x: number; z: number }[];
  /** Whether a building stands within `r` m of (x, z); absent = not known (no building data loaded). */
  building?(x: number, z: number, r: number): boolean;
  /** P14-F5-T2: what stands within `reach` m of (x, z), each with its radius: a crown touches none of them. */
  obstacles?(x: number, z: number, reach: number): { x: number; z: number; r: number }[];
}

/** Trees stand this far (m) from the road's edge: behind the sidewalk's wall, so no car can reach a trunk. */
export const STREET_TREE_M = 3.2;
/** Metres between two trees of a row. */
export const STREET_TREE_STEP = 12;
/** No tree this close (m) to a road sign. */
export const SIGN_CLEAR = 15;
/** No tree this close (m) to a building, and none whose crown reaches one (P14-F5-T2). */
export const BUILDING_CLEAR = 1;
/** The largest crown radius of a street tree (m). */
export const STREET_CROWN_MAX = 2.5;
/** Half the length of a bus shelter (m), for `streetTreeObstacles`. */
const SHELTER_HALF_M = 2.5;
const LAMP_POST_M = 0.3;
const END_CLEAR = 6; // m past the widest road at a junction, so no tree stands in the corner of two sidewalks
const CELL = 200;

/** Finds street trees in the 200 m squares round a point, made on first use from the roads in and near each square. */
export function createStreetTreeFinder(graph: RoadGraph, opts: StreetTreeOptions): TreeFinder {
  const cells = new Map<string, Tree[]>();
  const signCells = new Map<string, { x: number; z: number }[]>();
  for (const s of opts.signs ?? []) {
    const key = `${Math.floor(s.x / CELL)},${Math.floor(s.z / CELL)}`;
    const list = signCells.get(key);
    if (list) list.push(s); else signCells.set(key, [s]);
  }
  const nearSign = (x: number, z: number): boolean => {
    for (let i = Math.floor((x - SIGN_CLEAR) / CELL); i <= Math.floor((x + SIGN_CLEAR) / CELL); i++) {
      for (let j = Math.floor((z - SIGN_CLEAR) / CELL); j <= Math.floor((z + SIGN_CLEAR) / CELL); j++) {
        for (const s of signCells.get(`${i},${j}`) ?? []) if ((s.x - x) ** 2 + (s.z - z) ** 2 < SIGN_CLEAR * SIGN_CLEAR) return true;
      }
    }
    return false;
  };
  const ends = new Map<number, number>(); // node id -> road ends there
  const endsAt = (id: number): number => {
    let n = ends.get(id);
    if (n !== undefined) return n;
    const pos = graph.nodes.get(id)?.pos;
    n = 0;
    if (pos) for (const e of graph.edgesNear(pos.x - 1, pos.z - 1, pos.x + 1, pos.z + 1)) n += (e.from === id ? 1 : 0) + (e.to === id ? 1 : 0);
    ends.set(id, n);
    return n;
  };

  const make = (cx: number, cz: number): Tree[] => {
    const x0 = cx * CELL, z0 = cz * CELL, R = 40;
    const near = graph.edgesNear(x0 - R, z0 - R, x0 + CELL + R, z0 + CELL + R);
    const segs: { e: RoadEdge; a: Vec3; b: Vec3 }[] = [];
    for (const e of near) for (let i = 1; i < e.points.length; i++) segs.push({ e, a: e.points[i - 1], b: e.points[i] });
    const widest = (id: number): number => Math.max(0, ...near.filter((e) => e.from === id || e.to === id).map((e) => e.width / 2));
    const out: Tree[] = [];
    for (const e of near) {
      if (!opts.street(e) || e.bridge || e.tunnel || e.layer !== 0 || e.points.length < 2) continue;
      // trees hang on the edge's own seed: the same street gets the same row whichever square asks first
      const random = createRng(Math.imul(e.id + 1, 2654435761) ^ 0x5bd1e995);
      const free0 = endsAt(e.from) >= 3 ? widest(e.from) + END_CLEAR : 0;
      const free1 = endsAt(e.to) >= 3 ? widest(e.to) + END_CLEAR : 0;
      const d = e.width / 2 + STREET_TREE_M;
      let s = 0;
      for (const side of [1, -1] as const) {
        s = 0;
        let next = free0 + STREET_TREE_STEP / 2;
        for (let i = 1; i < e.points.length; i++) {
          const a = e.points[i - 1], b = e.points[i], len = Math.hypot(b.x - a.x, b.z - a.z);
          for (; len > 0 && next <= s + len; next += STREET_TREE_STEP) {
            // every place takes the same numbers from the sequence, whether a tree stands there or not
            const k = Math.floor(random() * STREET_TREE_KINDS.length), size = random(), turn = random() * Math.PI * 2, shade = random();
            if (next > e.length - free1) continue;
            const t = (next - s) / len, ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
            // right of the direction (ux, uz) is (-uz, ux): x = east, z = south
            const x = a.x + (b.x - a.x) * t - uz * d * side, z = a.z + (b.z - a.z) * t + ux * d * side;
            if (Math.floor(x / CELL) !== cx || Math.floor(z / CELL) !== cz) continue;
            if (!clearOfRoads(segs, x, z) || nearSign(x, z)) continue;
            // compact crowns (P14-F5-T2): 1.7 to 2.4 m across a half, on a trunk bare for 2.3 m or more (`TREE_CROWN_FROM`)
            const kind = STREET_TREE_KINDS[k];
            const height = kind === 'cherry' ? 5.5 + size * 2 : 7 + size * 3;
            const radius = height * (kind === 'cherry' ? 0.3 : 0.24);
            if (opts.building?.(x, z, Math.max(BUILDING_CLEAR, radius))) continue;
            if (opts.obstacles?.(x, z, radius + 4).some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (radius + o.r) ** 2)) continue;
            out.push({ kind, x, z, roadY: a.y + (b.y - a.y) * t, height, radius, turn, shade });
          }
          s += len;
        }
      }
    }
    return out;
  };

  return {
    near(p, radius) {
      const out: Tree[] = [];
      for (let cx = Math.floor((p.x - radius) / CELL); cx <= Math.floor((p.x + radius) / CELL); cx++) {
        for (let cz = Math.floor((p.z - radius) / CELL); cz <= Math.floor((p.z + radius) / CELL); cz++) {
          const key = `${cx},${cz}`;
          let trees = cells.get(key);
          if (!trees) cells.set(key, (trees = make(cx, cz)));
          for (const t of trees) if ((t.x - p.x) ** 2 + (t.z - p.z) ** 2 <= radius * radius) out.push(t);
        }
      }
      return out;
    },
  };
}

/** `StreetTreeOptions.obstacles` from the street's own furniture: bus shelters (as a disc over their length) and lamp posts. */
export function streetTreeObstacles(furniture: FurnitureFinder, lamps: LampFinder): NonNullable<StreetTreeOptions['obstacles']> {
  return (x, z, reach) => [
    ...furniture.near({ x, z }, reach + SHELTER_HALF_M).filter((f) => f.kind === 'busStop').map((f) => ({ x: f.x, z: f.z, r: SHELTER_HALF_M })),
    ...lamps.near({ x, y: 0, z }, reach + LAMP_POST_M, 16).map((l) => ({ x: l.foot.x, z: l.foot.z, r: LAMP_POST_M })),
  ];
}

/**
 * Building outlines (flat rings x0, z0, ...) by 50 m square, for `StreetTreeOptions.building` and for leaving out trees
 * once the buildings of a place are known (P14-F5-T2). An outline added twice is kept once.
 */
export function createFootprintIndex(): { add(rings: readonly number[][]): void; near(x: number, z: number, r: number): boolean; readonly size: number } {
  const S = 50;
  const cells = new Map<string, number[][]>();
  const seen = new Set<string>();
  return {
    add(rings) {
      for (const ring of rings) {
        if (ring.length < 6) continue;
        const id = `${ring.length}:${ring[0]},${ring[1]},${ring[2]},${ring[3]}`;
        if (seen.has(id)) continue;
        seen.add(id);
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (let i = 0; i < ring.length; i += 2) { x0 = Math.min(x0, ring[i]); x1 = Math.max(x1, ring[i]); z0 = Math.min(z0, ring[i + 1]); z1 = Math.max(z1, ring[i + 1]); }
        for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) {
          for (let j = Math.floor(z0 / S); j <= Math.floor(z1 / S); j++) {
            const l = cells.get(`${i},${j}`);
            if (l) l.push(ring); else cells.set(`${i},${j}`, [ring]);
          }
        }
      }
    },
    near(x, z, r) {
      for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) {
        for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) {
          for (const ring of cells.get(`${i},${j}`) ?? []) {
            let inside = false;
            const n = ring.length / 2;
            for (let a = 0, b = n - 1; a < n; b = a++) {
              const ax = ring[a * 2], az = ring[a * 2 + 1], bx = ring[b * 2], bz = ring[b * 2 + 1];
              if ((az > z) !== (bz > z) && x < ax + ((z - az) / (bz - az)) * (bx - ax)) inside = !inside;
              const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
              const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
              if ((x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2 < r * r) return true;
            }
            if (inside) return true;
          }
        }
      }
      return false;
    },
    get size() { return seen.size; },
  };
}

/** Whether (x, z) lies at least STREET_TREE_M from the edge of every road: on nobody's road or sidewalk. */
function clearOfRoads(segs: { e: RoadEdge; a: Vec3; b: Vec3 }[], x: number, z: number): boolean {
  for (const { e, a, b } of segs) {
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    if (Math.hypot(x - a.x - t * dx, z - a.z - t * dz) < e.width / 2 + STREET_TREE_M - 0.01) return false;
  }
  return true;
}

// P13-F2-T2: street furniture. Benches, bins, hydrants and bus stops on the outer part of town sidewalks, behind the
// people's walking line; not solid (Detail Plan section 5): a car or a person passes through them.

export type FurnitureKind = 'bench' | 'bin' | 'hydrant' | 'busStop';

export interface Furniture {
  kind: FurnitureKind;
  x: number;
  y: number;
  z: number;
  /** Radians clockwise from -z: the way the road runs there; a bench and a shelter face the road. */
  heading: number;
  /** +1 = right of the road's direction, -1 = left. */
  side: 1 | -1;
}

export interface FurnitureFinder {
  /** The furniture within `radius` m of `p`, made on first use per 200 m square; the same for the same seed, always. */
  near(p: { x: number; z: number }, radius: number): Furniture[];
}

/** Furniture stands this far (m) from the road's edge, behind the people (they walk at half the sidewalk's width). */
export const FURNITURE_FROM_M = 2.2;
export const FURNITURE_TO_M = 2.6;
/** No furniture this close (m) to a junction. */
export const FURNITURE_JUNCTION_M = 10;
const FURNITURE_STEP = 24; // m between two places of a row, half way between two trees
/** A block of one of these gets a bus stop on its right, at its second place (a block between two junctions is about 100 m). */
const BUS_STREETS = new Set(['primary', 'secondary', 'tertiary']);

/** Finds furniture on town streets (`street`), from a seed per edge and `seed`. */
export function createFurnitureFinder(graph: RoadGraph, opts: { street(e: RoadEdge): boolean; seed?: number }): FurnitureFinder {
  const cells = new Map<string, Furniture[]>();
  const nodeEnds = new Map<number, number>();
  const endsAt = (id: number): number => {
    let n = nodeEnds.get(id);
    if (n !== undefined) return n;
    const pos = graph.nodes.get(id)?.pos;
    n = 0;
    if (pos) for (const e of graph.edgesNear(pos.x - 1, pos.z - 1, pos.x + 1, pos.z + 1)) n += (e.from === id ? 1 : 0) + (e.to === id ? 1 : 0);
    nodeEnds.set(id, n);
    return n;
  };

  const make = (cx: number, cz: number): Furniture[] => {
    const x0 = cx * CELL, z0 = cz * CELL, R = 40;
    const near = graph.edgesNear(x0 - R, z0 - R, x0 + CELL + R, z0 + CELL + R);
    const segs: { e: RoadEdge; a: Vec3; b: Vec3 }[] = [];
    for (const e of near) for (let i = 1; i < e.points.length; i++) segs.push({ e, a: e.points[i - 1], b: e.points[i] });
    // junctions: nodes where 3 or more road ends meet, as far as their widest road's half width plus FURNITURE_JUNCTION_M
    const junctions: { x: number; z: number; r: number }[] = [];
    const seen = new Set<number>();
    for (const e of near) for (const id of [e.from, e.to]) {
      if (seen.has(id)) continue;
      seen.add(id);
      const pos = graph.nodes.get(id)?.pos;
      if (!pos || endsAt(id) < 3) continue;
      const w = Math.max(...near.filter((o) => o.from === id || o.to === id).map((o) => o.width / 2));
      junctions.push({ x: pos.x, z: pos.z, r: w + FURNITURE_JUNCTION_M });
    }
    const out: Furniture[] = [];
    for (const e of near) {
      if (!opts.street(e) || e.bridge || e.tunnel || e.layer !== 0 || e.points.length < 2) continue;
      const random = createRng(Math.imul(e.id + 1, 2246822519) ^ Math.imul((opts.seed ?? 0) + 1, 3266489917));
      const bus = BUS_STREETS.has(e.highway);
      for (const side of [1, -1] as const) {
        let s = 0, next = FURNITURE_STEP / 2 + STREET_TREE_STEP / 2, count = 0;
        for (let i = 1; i < e.points.length; i++) {
          const a = e.points[i - 1], b = e.points[i], len = Math.hypot(b.x - a.x, b.z - a.z);
          for (; len > 0 && next <= s + len; next += FURNITURE_STEP) {
            // every place takes the same numbers from the sequence, whether something stands there or not
            const pick = random(), off = FURNITURE_FROM_M + random() * (FURNITURE_TO_M - FURNITURE_FROM_M);
            const kind: FurnitureKind | null = bus && side === 1 && count++ === 1 ? 'busStop'
              : pick < 0.3 ? 'hydrant' : pick < 0.55 ? 'bin' : pick < 0.75 ? 'bench' : null;
            if (!kind) continue;
            const t = (next - s) / len, ux = (b.x - a.x) / len, uz = (b.z - a.z) / len, d = e.width / 2 + off;
            const x = a.x + (b.x - a.x) * t - uz * d * side, z = a.z + (b.z - a.z) * t + ux * d * side;
            if (Math.floor(x / CELL) !== cx || Math.floor(z / CELL) !== cz) continue;
            if (junctions.some((j) => (j.x - x) ** 2 + (j.z - z) ** 2 < j.r * j.r)) continue;
            if (!clearOf(segs, x, z, e, FURNITURE_FROM_M - 0.01)) continue;
            out.push({ kind, x, y: a.y + (b.y - a.y) * t, z, heading: Math.atan2(ux, -uz), side });
          }
          s += len;
        }
      }
    }
    return out;
  };

  return {
    near(p, radius) {
      const out: Furniture[] = [];
      for (let cx = Math.floor((p.x - radius) / CELL); cx <= Math.floor((p.x + radius) / CELL); cx++) {
        for (let cz = Math.floor((p.z - radius) / CELL); cz <= Math.floor((p.z + radius) / CELL); cz++) {
          const key = `${cx},${cz}`;
          let items = cells.get(key);
          if (!items) cells.set(key, (items = make(cx, cz)));
          for (const f of items) if ((f.x - p.x) ** 2 + (f.z - p.z) ** 2 <= radius * radius) out.push(f);
        }
      }
      return out;
    },
  };
}

/** Whether (x, z) lies at least `own` m from the edge of `e` and STREET_TREE_M from every other road: on no other sidewalk. */
function clearOf(segs: { e: RoadEdge; a: Vec3; b: Vec3 }[], x: number, z: number, e: RoadEdge, own: number): boolean {
  for (const { e: o, a, b } of segs) {
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    if (Math.hypot(x - a.x - t * dx, z - a.z - t * dz) < o.width / 2 + (o === e ? own : STREET_TREE_M)) return false;
  }
  return true;
}

export interface FurnitureLayer {
  readonly group: Group;
  update(focus: Vec3): void;
  dispose(): void;
}

const MAX_FURNITURE = 1500;
const FURNITURE_RADIUS = 220; // m
const FURNITURE_REBUILD_M = 20;

/** Draws the furniture round the player in 4 draw calls, one per kind. */
export function createFurnitureLayer(finder: FurnitureFinder): FurnitureLayer {
  const group = new Group();
  group.name = 'street-furniture';
  const box = (w: number, h: number, d: number, y0 = 0): BufferGeometry => new BoxGeometry(w, h, d).translate(0, y0 + h / 2, 0);
  const geos: Record<FurnitureKind, BufferGeometry> = {
    bench: box(1.8, 0.45, 0.5),
    bin: box(0.5, 0.95, 0.5),
    hydrant: box(0.3, 0.75, 0.3),
    busStop: box(3.2, 2.5, 1.2),
  };
  const colours: Record<FurnitureKind, number> = { bench: 0x6b4a2e, bin: 0x2f4a38, hydrant: 0xc23b22, busStop: 0x8ea2ad };
  const meshes = (Object.keys(geos) as FurnitureKind[]).map((kind) => {
    const m = new InstancedMesh(geos[kind], new MeshLambertMaterial({ color: colours[kind] }), MAX_FURNITURE);
    m.name = kind;
    m.count = 0;
    m.frustumCulled = false;
    group.add(m);
    return m;
  });
  let last: Vec3 | null = null;
  const mat = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), at = new Vector3(), one = new Vector3(1, 1, 1);
  return {
    group,
    update(focus) {
      if (last && Math.hypot(focus.x - last.x, focus.z - last.z) < FURNITURE_REBUILD_M) return;
      last = { ...focus };
      group.position.set(focus.x, focus.y, focus.z); // instances stay near 0: 32-bit matrices lose centimetres far out
      const items = finder.near(focus, FURNITURE_RADIUS);
      for (const m of meshes) {
        let n = 0;
        for (const f of items) {
          if (f.kind !== m.name || n >= MAX_FURNITURE) continue;
          // long side along the road; heading is clockwise from -z, three's turn is anticlockwise from +z
          q.setFromAxisAngle(up, Math.PI - f.heading);
          m.setMatrixAt(n++, mat.compose(at.set(f.x - focus.x, f.y - focus.y, f.z - focus.z), q, one));
        }
        m.count = n;
        m.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      for (const m of meshes) {
        m.geometry.dispose();
        (m.material as MeshLambertMaterial).dispose();
        m.dispose();
      }
    },
  };
}
