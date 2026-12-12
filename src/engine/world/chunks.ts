// Tasks P6-2: Spatial 2 km road chunking & on-demand load/unload manager (Design Doc 11 P6, D6).
// Pure world/sim module (no three.js): partitions a layered Corridor's surface triangles, wall collider boxes,
// and edge lines into 2,000 m x 2,000 m cells, and loads/unloads Rapier colliders (and optional render callbacks)
// relative to a floating origin so memory and f32 precision stay bounded over 150+ km drives.
import type { ColliderHandle, PhysicsWorld, StaticBox, Vec3 } from '../sim';
import type { Corridor } from './corridor';

export const DEFAULT_CHUNK_SIZE = 2_000;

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
}

const LINE_LIFT = 0.04;

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

/** Partitions a layered Corridor into spatial `chunkSize x chunkSize` chunks without altering road/wall geometry. */
export function partitionCorridorChunks(corridor: Corridor, chunkSize = DEFAULT_CHUNK_SIZE): RoadChunkIndex {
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

/** Manages on-demand loading/unloading of 2 km road chunks into Rapier + optional render hooks relative to `origin`. */
export function createRoadChunkManager(
  index: RoadChunkIndex,
  physics: PhysicsWorld,
  opts: RoadChunkManagerOptions = {},
): RoadChunkManager {
  const loadR = opts.loadRadius ?? 2;
  const unloadR = Math.max(loadR + 1, opts.unloadRadius ?? 3);
  const loaded = new Map<string, LoadedChunk>();
  let origin: Vec3 = { x: 0, y: 0, z: 0 };
  let lastCx = Number.NaN;
  let lastCz = Number.NaN;

  const mount = (data: RoadChunkData): LoadedChunk => {
    const shiftedPos = shiftFloat3(data.positions, origin);
    const trimesh = data.indices.length > 0 ? physics.addStaticTrimesh(shiftedPos, data.indices) : -1;
    const walls = data.boxes.length > 0 ? physics.addStaticBoxes(shiftBoxes(data.boxes, origin), { friction: 0 }) : -1;
    let disposeRender: (() => void) | undefined;
    if (opts.render) {
      const shiftedLines = shiftFloat3(data.lines, origin);
      const d = opts.render.onLoad(data, shiftedPos, shiftedLines);
      if (typeof d === 'function') disposeRender = d;
    }
    return { data, trimesh, walls, disposeRender };
  };

  const unmount = (c: LoadedChunk): void => {
    if (c.trimesh >= 0) physics.remove(c.trimesh);
    if (c.walls >= 0) physics.remove(c.walls);
    c.disposeRender?.();
  };

  return {
    update(worldPos) {
      const cx = Math.floor(worldPos.x / index.chunkSize);
      const cz = Math.floor(worldPos.z / index.chunkSize);
      if (cx === lastCx && cz === lastCz) return;
      lastCx = cx;
      lastCz = cz;

      // 1. Unload distant chunks
      for (const [key, item] of loaded) {
        if (Math.max(Math.abs(item.data.cx - cx), Math.abs(item.data.cz - cz)) > unloadR) {
          unmount(item);
          loaded.delete(key);
        }
      }

      // 2. Load nearby chunks
      for (let dx = -loadR; dx <= loadR; dx++) {
        for (let dz = -loadR; dz <= loadR; dz++) {
          const key = chunkKey(cx + dx, cz + dz);
          if (loaded.has(key)) continue;
          const data = index.chunks.get(key);
          if (!data) continue;
          loaded.set(key, mount(data));
        }
      }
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
    dispose() {
      for (const item of loaded.values()) unmount(item);
      loaded.clear();
      lastCx = Number.NaN;
      lastCz = Number.NaN;
    },
  };
}
