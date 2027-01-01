// P10-F10-T3: trees beside roads. Places come from a seed per map square, never from saved data; drawn near the player only.
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { createRng } from '../core';
import { tagShadows } from '../render';
import type { Vec3 } from '../sim';
import { createStreetMetres, type RoadEdge, type RoadGraph } from '../world';

/** `maple`, `oak`, `cherry`: city street trees (P13-F2-T1, street-furniture.ts). */
export type TreeKind = 'fir' | 'cedar' | 'maple' | 'oak' | 'cherry';

export interface Tree {
  kind: TreeKind;
  x: number;
  z: number;
  /** Height (m) of the nearest road: the ground there, as far as the road network knows. */
  roadY: number;
  height: number;
  /** Radius of the crown, m. */
  radius: number;
  turn: number;
  /** 0..1, for the colour. */
  shade: number;
}

export interface TreePlaceOptions {
  /** Share of places (0..1) that hold a tree. `roadY` = height of the nearest road, `streetM` = metres of road in the 400 m square around. */
  density(x: number, z: number, roadY: number, streetM: number): number;
  /** Free space (m) from the edge of road `e` to the nearest trunk. */
  clear(e: RoadEdge): number;
  /** Share of cedars, the rest are firs. */
  cedars?: number;
}

export interface TreeFinder {
  /** The trees of the 100 m squares that touch the circle, made on first use; the same for the same square, always. */
  near(p: { x: number; z: number }, radius: number): Tree[];
}

const CELL = 100; // m, one seed each
const SPOT = 6.5; // m between two possible trunks before they are shifted
const REACH = 85; // m; farther from every road nothing grows: it would be hidden behind the first rows
const KEEP = 400; // squares remembered

/** Finds tree places around a point. Cost per new square: its 225 spots times the road pieces within REACH (tens). */
export function createTreeFinder(graph: RoadGraph, opts: TreePlaceOptions): TreeFinder {
  const cells = new Map<string, Tree[]>();

  const streetM = createStreetMetres(graph);

  const make = (cx: number, cz: number): Tree[] => {
    const x0 = cx * CELL, z0 = cz * CELL;
    const segs: { a: Vec3; b: Vec3; half: number; off: boolean }[] = [];
    for (const e of graph.edgesNear(x0 - REACH, z0 - REACH, x0 + CELL + REACH, z0 + CELL + REACH)) {
      const half = e.width / 2 + opts.clear(e), r = Math.max(REACH, half);
      for (let i = 1; i < e.points.length; i++) {
        const a = e.points[i - 1], b = e.points[i];
        if (Math.max(a.x, b.x) < x0 - r || Math.min(a.x, b.x) > x0 + CELL + r || Math.max(a.z, b.z) < z0 - r || Math.min(a.z, b.z) > z0 + CELL + r) continue;
        segs.push({ a, b, half, off: e.bridge || e.tunnel || e.layer !== 0 });
      }
    }
    if (!segs.length) return [];
    const town = streetM(x0 + CELL / 2, z0 + CELL / 2);
    const random = createRng(Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663));
    const out: Tree[] = [];
    const n = Math.floor(CELL / SPOT);
    for (let k = 0; k < n * n; k++) {
      // beside a bridge or over a tunnel the road says nothing about the ground (water, a street below): no tree
      // every spot takes the same numbers from the sequence, whether a tree stands there or not
      const x = x0 + ((k % n) + random()) * (CELL / n), z = z0 + (Math.floor(k / n) + random()) * (CELL / n);
      const chance = random(), kind: TreeKind = random() < (opts.cedars ?? 0.3) ? 'cedar' : 'fir';
      const size = random(), turn = random() * Math.PI * 2, shade = random();
      let near = Infinity, roadY = 0, free = true, ground = true;
      for (const { a, b, half, off } of segs) {
        const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
        const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
        const d = Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
        if (d < half) { free = false; break; }
        if (d < near) { near = d; roadY = a.y + t * (b.y - a.y); ground = !off; }
      }
      if (!free || !ground || near > REACH || chance >= opts.density(x, z, roadY, town)) continue;
      const height = kind === 'fir' ? 16 + size * size * 24 : 13 + size * 15;
      out.push({ kind, x, z, roadY, height, radius: height * (kind === 'fir' ? 0.13 : 0.18), turn, shade });
    }
    return out;
  };

  return {
    near(p, radius) {
      const out: Tree[] = [];
      for (let cx = Math.floor((p.x - radius) / CELL); cx <= Math.floor((p.x + radius) / CELL); cx++) {
        for (let cz = Math.floor((p.z - radius) / CELL); cz <= Math.floor((p.z + radius) / CELL); cz++) {
          const gx = Math.max(cx * CELL - p.x, 0, p.x - (cx + 1) * CELL), gz = Math.max(cz * CELL - p.z, 0, p.z - (cz + 1) * CELL);
          if (Math.hypot(gx, gz) > radius) continue;
          const key = `${cx},${cz}`;
          let trees = cells.get(key);
          if (!trees) cells.set(key, (trees = make(cx, cz)));
          else { cells.delete(key); cells.set(key, trees); } // keeps the order of use
          for (const t of trees) out.push(t);
        }
      }
      for (const key of cells.keys()) {
        if (cells.size <= KEEP) break;
        cells.delete(key);
      }
      return out;
    },
  };
}

/** Rings of a cone-shaped shell: [height 0..1, radius 0..1]; a tier's ring hangs over the one below it. */
type Tier = [bottom: number, top: number, radius: number];

/**
 * One tree of height 1 and crown radius 1 as a single mesh: a trunk that also reaches below the ground (slopes), and
 * crown tiers as open cones, darker underneath. Douglas fir: narrow tiers with bare trunk below. Cedar: a wide, full skirt to the ground.
 */
function treeGeometry(tiers: Tier[], trunkR: number, sides: number): BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const BARK = [3.5, 0.9, 1.1] /* times the green of the tree = brown */, TRUNK_SIDES = 5;
  const trunkTop = tiers[tiers.length - 1][0];
  for (let i = 0; i <= TRUNK_SIDES; i++) {
    const a = (i / TRUNK_SIDES) * Math.PI * 2;
    pos.push(Math.cos(a) * trunkR, -0.35, Math.sin(a) * trunkR, Math.cos(a) * trunkR * 0.5, trunkTop, Math.sin(a) * trunkR * 0.5);
    col.push(...BARK, ...BARK);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); }
  }
  tiers.forEach(([bottom, top, r], t) => {
    const base = pos.length / 3;
    for (let i = 0; i <= sides; i++) {
      const a = ((i + (t % 2) / 2) / sides) * Math.PI * 2;
      const wob = i % 2 ? 0.84 : 1; // an uneven hem reads as branches
      pos.push(Math.cos(a) * r * wob, bottom + (i % 2 ? 0.015 : 0), Math.sin(a) * r * wob);
      col.push(0.55, 0.55, 0.55);
    }
    const tip = pos.length / 3;
    pos.push(0, top, 0);
    col.push(1.15, 1.15, 1.15);
    for (let i = 0; i < sides; i++) idx.push(base + i, tip, base + i + 1);
  });
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Where a tree's crown starts, as a share of its height: below it the trunk is bare (the first tier of its shape). */
export const TREE_CROWN_FROM: Record<TreeKind, number> = { fir: 0.2, cedar: 0.05, maple: 0.36, oak: 0.36, cherry: 0.42 };

const GEOMETRY: Record<TreeKind, () => BufferGeometry> = {
  fir: () => treeGeometry([[TREE_CROWN_FROM.fir, 0.52, 1], [0.38, 0.7, 0.82], [0.56, 0.86, 0.58], [0.74, 1, 0.34]], 0.16, 8),
  cedar: () => treeGeometry([[TREE_CROWN_FROM.cedar, 0.5, 1], [0.3, 0.76, 0.74], [0.56, 1, 0.46]], 0.2, 8),
  // round crowns on a high bare trunk (P14-F5-T2: a car, a sign and a shelter fit under them): wide tiers stacked close
  maple: () => treeGeometry([[TREE_CROWN_FROM.maple, 0.74, 0.95], [0.5, 0.9, 1], [0.68, 1, 0.7]], 0.09, 9),
  oak: () => treeGeometry([[TREE_CROWN_FROM.oak, 0.66, 1], [0.48, 0.84, 0.96], [0.64, 1, 0.74]], 0.11, 9),
  cherry: () => treeGeometry([[TREE_CROWN_FROM.cherry, 0.72, 1], [0.54, 0.88, 0.9], [0.68, 1, 0.6]], 0.08, 8),
};
const TINT: Record<TreeKind, [number, number]> = {
  fir: [0x2a4d36, 0x426b48], cedar: [0x40632f, 0x5b7d45],
  maple: [0x4f7a2e, 0x6f9a3c], oak: [0x3f6326, 0x5a7f34], cherry: [0x6a7a3a, 0x8f9c50],
};

/** Ceiling of drawn trees; the nearest are kept. */
export const MAX_TREES = 20_000;
const REBUILD_M = 40; // m the player moves before the set is made again

export interface TreeLayer {
  readonly group: Group;
  /** Plants the trees around `focus`; does nothing until it has moved `moveM`. `force`: the ground under them changed. */
  update(focus: Vec3, force?: boolean): void;
  count(): number;
  dispose(): void;
}

/** Draws the trees within `radius` m, one draw call per kind. `groundAt` = height of the drawn ground at a trunk; `moveM` = how far the player moves before they are placed again. */
export function createTreeLayer(finder: TreeFinder, groundAt: (t: Tree) => number, radius = 420, moveM = REBUILD_M): TreeLayer {
  const group = new Group();
  group.name = 'trees';
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const kinds = Object.keys(GEOMETRY) as TreeKind[];
  const geos = Object.fromEntries(kinds.map((k) => [k, GEOMETRY[k]()])) as Record<TreeKind, BufferGeometry>;
  const meshes = new Map<TreeKind, InstancedMesh>();
  const room = (kind: TreeKind, n: number): InstancedMesh => {
    const old = meshes.get(kind);
    if (old && old.instanceMatrix.count >= n) return old;
    if (old) { group.remove(old); old.dispose(); }
    const m = new InstancedMesh(geos[kind], material, Math.max(256, Math.ceil(n * 1.5)));
    m.name = kind;
    m.frustumCulled = false;
    meshes.set(kind, m);
    tagShadows(m);
    group.add(m);
    group.children.sort((a, b) => kinds.indexOf(a.name as TreeKind) - kinds.indexOf(b.name as TreeKind)); // a bigger mesh keeps its kind's place
    return m;
  };
  let last: Vec3 | null = null, drawn = 0;
  const mat = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), at = new Vector3(), scale = new Vector3(), color = new Color(), dark = new Color(), light = new Color();
  return {
    group,
    count: () => drawn,
    update(focus, force = false) {
      if (!force && last && Math.hypot(focus.x - last.x, focus.z - last.z) < moveM) return;
      last = { ...focus };
      let trees = finder.near(focus, radius);
      if (trees.length > MAX_TREES) {
        const d2 = (t: Tree): number => (t.x - focus.x) ** 2 + (t.z - focus.z) ** 2;
        trees = trees.sort((a, b) => d2(a) - d2(b)).slice(0, MAX_TREES);
      }
      drawn = trees.length;
      group.position.set(focus.x, focus.y, focus.z); // instances stay near 0: 32-bit matrices lose centimetres far out
      for (const kind of kinds) {
        const own = trees.filter((t) => t.kind === kind);
        // fir and cedar first, always (as before P13); a city kind gets its mesh (and draw call) once one of it is near
        if (!own.length && !meshes.has(kind) && kind !== 'fir' && kind !== 'cedar') continue;
        const m = room(kind, own.length);
        dark.set(TINT[kind][0]);
        light.set(TINT[kind][1]);
        own.forEach((t, i) => {
          at.set(t.x - focus.x, groundAt(t) - focus.y, t.z - focus.z);
          m.setMatrixAt(i, mat.compose(at, q.setFromAxisAngle(up, t.turn), scale.set(t.radius, t.height, t.radius)));
          m.setColorAt(i, color.lerpColors(dark, light, t.shade));
        });
        m.count = own.length;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      for (const m of meshes.values()) m.dispose();
      for (const g of Object.values(geos)) g.dispose();
      material.dispose();
    },
  };
}
