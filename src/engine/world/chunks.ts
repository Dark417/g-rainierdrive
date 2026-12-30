// Tasks P6-2: Spatial road chunking (1 km since P13-F0-T1, 2 km before) & on-demand load/unload manager (Design Doc 11 P6, D6).
// Pure world/sim module (no three.js): partitions a layered Corridor's surface triangles, wall collider boxes,
// and edge lines into 2,000 m x 2,000 m cells, and loads/unloads Rapier colliders (and optional render callbacks)
// relative to a floating origin so memory and f32 precision stay bounded over 150+ km drives.
import type { ColliderHandle, PhysicsWorld, StaticBox, Vec3 } from '../sim';
import type { Corridor } from './corridor';

export const DEFAULT_CHUNK_SIZE = 1_000;

export interface RoadChunkData {
  readonly key: string;
  readonly cx: number;
  readonly cz: number;
  /** World-space road surface vertices (x, y, z) and triangle indices. */
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
  /** World-space layered wall collider boxes (friction 0). */
  readonly boxes: readonly StaticBox[];
  /** World-space road edge line segments: x1, y1, z1, x2, y2, z2, ... */
  readonly lines: Float32Array;
  /**
   * Road triangles filed in a neighbour chunk (by centroid) whose box overlaps this chunk, world space; from the
   * per-region corridor only (the eager partition leaves it out: its neighbours are built anyway).
   */
  readonly overlap?: { readonly positions: Float32Array; readonly indices: Uint32Array };
  /** With soft edges: the first `roadIndices` of `indices` are road, the rest is the strip beside it. */
  readonly roadIndices?: number;
  /** With medians: what is drawn on them (world space, no collider); the first `grassIndices` are grass, the rest brick. */
  readonly median?: { readonly positions: Float32Array; readonly indices: Uint32Array; readonly grassIndices: number };
}

export interface RoadChunkIndex {
  readonly chunkSize: number;
  readonly chunks: ReadonlyMap<string, RoadChunkData>;
  readonly total: number;
}

export interface ChunkRenderHooks {
  /** Called when a chunk becomes active (or rebuilt after an origin shift); positions/lines are already origin-shifted. */
  onLoad(chunk: RoadChunkData, shiftedPositions: Float32Array, shiftedLines: Float32Array): (() => void) | void;
}

export interface RoadChunkManagerOptions {
  /** Load chunks within this Chebyshev cell radius around the car (default 2 -> 5x5 = 10 km window). */
  loadRadius?: number;
  /** Unload chunks beyond this Chebyshev cell radius (default 3 -> hysteresis prevents thrashing). */
  unloadRadius?: number;
  /** Optional render callbacks for loading/unloading chunk meshes. */
  render?: ChunkRenderHooks;
  /**
   * Chunks whose square lies within this many metres of the car load in the `update` that finds them so; the rest of
   * the load window loads one per `deferEvery` later `update` calls, nearest first (default Infinity: all at once).
   */
  immediateM?: number;
  /** `update` calls between two deferred loads (default 1). */
  deferEvery?: number;
  /** `update` calls before the first of those is counted (default 0): the steps a scene takes before its first frame. */
  deferFrom?: number;
  /** P10-F2-T1: more static boxes (world space, default friction) mounted and removed with chunk `key`, e.g. buildings. */
  extraBoxes?: (key: string) => readonly StaticBox[];
}

export interface RoadChunkManager {
  /** Ensures chunks around `worldPos` are loaded and distant chunks are unloaded. */
  update(worldPos: Vec3): void;
  /** Rebuilds all currently loaded chunk colliders & render meshes relative to `newOrigin` (D6 floating origin). */
  rebase(newOrigin: Vec3): void;
  /** Current number of loaded chunks and total indexed chunks. */
  stats(): { loaded: number; total: number };
  /** Removes all loaded colliders and render hooks. */
  dispose(): void;
  /** Mounts the `extraBoxes` of every loaded chunk again (after they changed, e.g. buildings arrived). */
  reloadExtras(): void;
}

const LINE_LIFT = 0.04;

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

/**
 * A chunk map that builds each chunk on first `get` (corridors built per region, City start time card A). It keeps the
 * full `ReadonlyMap` behaviour (review PR12 round 2): `has` and `size` answer from the keys with road without building;
 * iterating builds every chunk. A key whose region turns out empty is dropped on its first build.
 */
class LazyChunks implements ReadonlyMap<string, RoadChunkData> {
  private readonly built = new Map<string, RoadChunkData>();
  private readonly keysWithRoad: Set<string>;
  constructor(private readonly make: (key: string) => RoadChunkData | null, keysWithRoad: ReadonlySet<string>) {
    this.keysWithRoad = new Set(keysWithRoad);
  }
  get(key: string): RoadChunkData | undefined {
    if (!this.built.has(key) && this.keysWithRoad.has(key)) {
      const d = this.make(key);
      if (d) this.built.set(key, d);
      else this.keysWithRoad.delete(key);
    }
    return this.built.get(key);
  }
  /** Whether the chunk has road (without building it). */
  has(key: string): boolean {
    return this.keysWithRoad.has(key);
  }
  get size(): number {
    return this.keysWithRoad.size;
  }
  *entries(): MapIterator<[string, RoadChunkData]> {
    for (const k of [...this.keysWithRoad]) {
      const d = this.get(k);
      if (d) yield [k, d];
    }
  }
  *keys(): MapIterator<string> {
    for (const [k] of this.entries()) yield k;
  }
  *values(): MapIterator<RoadChunkData> {
    for (const [, d] of this.entries()) yield d;
  }
  [Symbol.iterator](): MapIterator<[string, RoadChunkData]> {
    return this.entries();
  }
  forEach(cb: (value: RoadChunkData, key: string, map: ReadonlyMap<string, RoadChunkData>) => void, thisArg?: unknown): void {
    for (const [k, d] of this.entries()) cb.call(thisArg, d, k, this);
  }
}

/** Partitions a layered Corridor into spatial `chunkSize x chunkSize` chunks without altering road/wall geometry. */
export function partitionCorridorChunks(corridor: Corridor, chunkSize = DEFAULT_CHUNK_SIZE): RoadChunkIndex {
  // A corridor built per region of the same size hands out chunks lazily: nothing is built until a chunk is asked for.
  if (corridor.region && corridor.regionKeys && corridor.regionSize === chunkSize) {
    const region = corridor.region.bind(corridor);
    const keys = new Set(corridor.regionKeys().map(([cx, cz]) => chunkKey(cx, cz)));
    const make = (key: string): RoadChunkData | null => {
      const [cx, cz] = key.split(',').map(Number);
      const r = region(cx, cz);
      if (!r) return null;
      const lines: number[] = [];
      if (r.edgeLines) for (let k = 0; k < r.edgeLines.length; k++) lines.push(r.edgeLines[k] + (k % 3 === 1 ? LINE_LIFT : 0));
      else for (let k = 0; k < r.walls.length / 4; k++) {
        lines.push(r.walls[k * 4], r.wallY[k * 2] + LINE_LIFT, r.walls[k * 4 + 1], r.walls[k * 4 + 2], r.wallY[k * 2 + 1] + LINE_LIFT, r.walls[k * 4 + 3]);
      }
      return { key, cx, cz, positions: r.positions, indices: r.indices, boxes: r.boxes, lines: new Float32Array(lines), overlap: r.overlap, roadIndices: r.roadIndices, median: r.median };
    };
    return { chunkSize, chunks: new LazyChunks(make, keys), total: keys.size };
  }
  const s = corridor.surface();
  const triBuckets = new Map<string, { cx: number; cz: number; tris: number[]; boxes: StaticBox[]; lines: number[] }>();
  const get = (cx: number, cz: number) => {
    const k = chunkKey(cx, cz);
    let b = triBuckets.get(k);
    if (!b) {
      b = { cx, cz, tris: [], boxes: [], lines: [] };
      triBuckets.set(k, b);
    }
    return b;
  };

  // 1. Partition surface triangles by centroid
  const pos = s.positions;
  const idx = s.indices;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    const mx = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3;
    const mz = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3;
    const bucket = get(Math.floor(mx / chunkSize), Math.floor(mz / chunkSize));
    bucket.tris.push(a, b, c);
  }

  // 2. Partition wall collider boxes by center
  const wallBoxes = corridor.wallBoxes?.() ?? [];
  for (const box of wallBoxes) {
    const bucket = get(Math.floor(box.center.x / chunkSize), Math.floor(box.center.z / chunkSize));
    bucket.boxes.push(box);
  }

  // 3. Partition edge lines by segment midpoint
  const w = corridor.walls;
  const wy = corridor.wallY;
  for (let k = 0; k < w.length / 4; k++) {
    const x1 = w[k * 4], z1 = w[k * 4 + 1], x2 = w[k * 4 + 2], z2 = w[k * 4 + 3];
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    const bucket = get(Math.floor(mx / chunkSize), Math.floor(mz / chunkSize));
    bucket.lines.push(x1, wy[k * 2] + LINE_LIFT, z1, x2, wy[k * 2 + 1] + LINE_LIFT, z2);
  }

  // Compact vertex arrays per chunk so each chunk's trimesh holds only its own vertices
  const chunks = new Map<string, RoadChunkData>();
  for (const [key, b] of triBuckets) {
    const remap = new Map<number, number>();
    const localPos: number[] = [];
    const localIdx = new Uint32Array(b.tris.length);
    for (let i = 0; i < b.tris.length; i++) {
      const oldV = b.tris[i];
      let newV = remap.get(oldV);
      if (newV === undefined) {
        newV = localPos.length / 3;
        remap.set(oldV, newV);
        localPos.push(pos[oldV * 3], pos[oldV * 3 + 1], pos[oldV * 3 + 2]);
      }
      localIdx[i] = newV;
    }
    chunks.set(key, {
      key,
      cx: b.cx,
      cz: b.cz,
      positions: new Float32Array(localPos),
      indices: localIdx,
      boxes: b.boxes,
      lines: new Float32Array(b.lines),
    });
  }

  return { chunkSize, chunks, total: chunks.size };
}

interface LoadedChunk {
  data: RoadChunkData;
  trimesh: ColliderHandle;
  walls: ColliderHandle;
  extras: ColliderHandle;
  disposeRender?: () => void;
}

function shiftFloat3(src: Float32Array, origin: Vec3): Float32Array {
  const out = new Float32Array(src.length);
  const ox = origin.x, oy = origin.y, oz = origin.z;
  for (let i = 0; i < src.length; i += 3) {
    out[i] = src[i] - ox;
    out[i + 1] = src[i + 1] - oy;
    out[i + 2] = src[i + 2] - oz;
  }
  return out;
}

function shiftBoxes(boxes: readonly StaticBox[], origin: Vec3): StaticBox[] {
  const ox = origin.x, oy = origin.y, oz = origin.z;
  return boxes.map((b) => ({
    center: { x: b.center.x - ox, y: b.center.y - oy, z: b.center.z - oz },
    halfExtents: b.halfExtents,
    rotationY: b.rotationY,
    rotation: b.rotation,
  }));
}

/** Manages on-demand loading/unloading of road chunks into Rapier + optional render hooks relative to `origin`. */
export function createRoadChunkManager(
  index: RoadChunkIndex,
  physics: PhysicsWorld,
  opts: RoadChunkManagerOptions = {},
): RoadChunkManager {
  const loadR = opts.loadRadius ?? 2;
  const unloadR = Math.max(loadR + 1, opts.unloadRadius ?? 3);
  const nowM = opts.immediateM ?? Infinity;
  const every = Math.max(1, opts.deferEvery ?? 1);
  const loaded = new Map<string, LoadedChunk>();
  /** Chunks of the load window still to load, nearest first. */
  let pending: [number, number][] = [];
  let calls = -(opts.deferFrom ?? 0);
  /** Distance from (x, z) to chunk (px, pz)'s square. */
  const gap = (x: number, z: number, px: number, pz: number): number => {
    const S = index.chunkSize;
    return Math.hypot(Math.max(px * S - x, 0, x - (px + 1) * S), Math.max(pz * S - z, 0, z - (pz + 1) * S));
  };
  const load = (px: number, pz: number): void => {
    const key = chunkKey(px, pz);
    if (loaded.has(key)) return;
    const data = index.chunks.get(key);
    if (data) loaded.set(key, mount(data));
  };
  let origin: Vec3 = { x: 0, y: 0, z: 0 };
  let lastCx = Number.NaN;
  let lastCz = Number.NaN;

  const mountExtras = (key: string): ColliderHandle => {
    const boxes = opts.extraBoxes?.(key) ?? [];
    return boxes.length > 0 ? physics.addStaticBoxes(shiftBoxes(boxes, origin)) : -1;
  };

  const mount = (data: RoadChunkData): LoadedChunk => {
    const shiftedPos = shiftFloat3(data.positions, origin);
    const trimesh = data.indices.length > 0 ? physics.addStaticTrimesh(shiftedPos, data.indices) : -1;
    const walls = data.boxes.length > 0 ? physics.addStaticBoxes(shiftBoxes(data.boxes, origin), { friction: 0 }) : -1;
    const extras = mountExtras(data.key);
    let disposeRender: (() => void) | undefined;
    if (opts.render) {
      const shiftedLines = shiftFloat3(data.lines, origin);
      const d = opts.render.onLoad(data, shiftedPos, shiftedLines);
      if (typeof d === 'function') disposeRender = d;
    }
    return { data, trimesh, walls, extras, disposeRender };
  };

  const unmount = (c: LoadedChunk): void => {
    if (c.trimesh >= 0) physics.remove(c.trimesh);
    if (c.walls >= 0) physics.remove(c.walls);
    if (c.extras >= 0) physics.remove(c.extras);
    c.disposeRender?.();
  };

  return {
    update(worldPos) {
      const cx = Math.floor(worldPos.x / index.chunkSize);
      const cz = Math.floor(worldPos.z / index.chunkSize);
      if (cx === lastCx && cz === lastCz) {
        if (!pending.length) return;
        // pending chunks the car came near load now; otherwise one every `every` calls, nearest first
        pending = pending.filter(([px, pz]) => {
          if (gap(worldPos.x, worldPos.z, px, pz) > nowM) return true;
          load(px, pz);
          return false;
        });
        if (pending.length && ++calls > 0 && calls % every === 0) {
          const [px, pz] = pending.shift()!;
          load(px, pz);
        }
        return;
      }
      lastCx = cx;
      lastCz = cz;

      // 1. Unload distant chunks
      for (const [key, item] of loaded) {
        if (Math.max(Math.abs(item.data.cx - cx), Math.abs(item.data.cz - cz)) > unloadR) {
          unmount(item);
          loaded.delete(key);
        }
      }

      // 2. Load nearby chunks (farther than nowM from the car: queued, nearest first)
      pending = [];
      for (let dx = -loadR; dx <= loadR; dx++) {
        for (let dz = -loadR; dz <= loadR; dz++) {
          const px = cx + dx, pz = cz + dz;
          if (loaded.has(chunkKey(px, pz)) || !index.chunks.has(chunkKey(px, pz))) continue;
          if (gap(worldPos.x, worldPos.z, px, pz) > nowM) pending.push([px, pz]);
          else load(px, pz);
        }
      }
      pending.sort((a, b) => gap(worldPos.x, worldPos.z, a[0], a[1]) - gap(worldPos.x, worldPos.z, b[0], b[1]));
    },
    rebase(newOrigin) {
      origin = { x: newOrigin.x, y: newOrigin.y, z: newOrigin.z };
      for (const [key, item] of loaded) {
        unmount(item);
        loaded.set(key, mount(item.data));
      }
    },
    stats() {
      return { loaded: loaded.size, total: index.total };
    },
    reloadExtras() {
      for (const c of loaded.values()) {
        if (c.extras >= 0) physics.remove(c.extras);
        c.extras = mountExtras(c.data.key);
      }
    },
    dispose() {
      for (const item of loaded.values()) unmount(item);
      loaded.clear();
      pending = [];
      lastCx = Number.NaN;
      lastCz = Number.NaN;
    },
  };
}
