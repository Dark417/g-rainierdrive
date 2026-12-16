// Plain one-colour ground for a road chunk, laid at road height, for the city scene without terrain tiles
// (`?tiles=off`, or no `data/cache/`). Visual only: no collider (Tasks P2-8 item 6; PR #12 review).
import type { RoadChunkData } from '../../engine/world';

/** Grid step of the ground mesh, metres. */
export const GROUND_STEP = 50;
/** The ground sits this far below the lowest road near each grid point. */
export const GROUND_DROP = 0.5;
/** Chunk borders hang a skirt this deep, so neighbouring chunks built on their own leave no gap. */
const SKIRT = 30;

/**
 * Builds the ground for one chunk of `size` metres: each grid point takes the lowest road height in the grid cells
 * around it, minus GROUND_DROP, so the ground stays under every road (overpasses included); cells with no road take
 * the mean of their neighbours. Positions are world space minus `origin`. Returns null for a chunk without road.
 * Road triangles are filed by centroid, so one can reach into the next chunk: pass the neighbouring chunks as
 * `neighbours` (add-only, PR #12 review round 2), and their triangles that overlap this chunk lower it too.
 * Grid cells whose centre (world x, z) is `covered` by terrain tiles are left out; null when none is left.
 */
export function buildChunkGround(
  chunk: RoadChunkData,
  size: number,
  origin: { x: number; y: number; z: number },
  neighbours: readonly RoadChunkData[] = [],
  covered?: (x: number, z: number) => boolean,
): { positions: Float32Array; indices: Uint32Array } | null {
  const n = Math.round(size / GROUND_STEP); // cells per side
  const x0 = chunk.cx * size, z0 = chunk.cz * size;
  const open: boolean[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) open.push(!covered?.(x0 + (i + 0.5) * GROUND_STEP, z0 + (j + 0.5) * GROUND_STEP));
  if (!open.includes(true)) return null;
  const cellMin = new Float64Array(n * n).fill(Infinity);
  const put = (x: number, y: number, z: number): void => {
    const i = Math.min(n - 1, Math.max(0, Math.floor((x - x0) / GROUND_STEP)));
    const j = Math.min(n - 1, Math.max(0, Math.floor((z - z0) / GROUND_STEP)));
    if (y < cellMin[j * n + i]) cellMin[j * n + i] = y;
  };
  // exact lowest road height per cell: each road triangle is clipped to every cell its box overlaps
  const cell = (v: number, o: number) => Math.min(n - 1, Math.max(0, Math.floor((v - o) / GROUND_STEP)));
  for (const src of [chunk, ...neighbours]) {
    const own = src === chunk;
    const p = src.positions, idx = src.indices;
    for (let t = 0; t < idx.length; t += 3) {
      const tri: number[][] = [0, 1, 2].map((e) => [p[idx[t + e] * 3], p[idx[t + e] * 3 + 1], p[idx[t + e] * 3 + 2]]);
      const minX = Math.min(tri[0][0], tri[1][0], tri[2][0]), maxX = Math.max(tri[0][0], tri[1][0], tri[2][0]);
      const minZ = Math.min(tri[0][2], tri[1][2], tri[2][2]), maxZ = Math.max(tri[0][2], tri[1][2], tri[2][2]);
      // a neighbour's triangle counts only where it overlaps this chunk
      if (!own && (maxX < x0 || minX > x0 + size || maxZ < z0 || minZ > z0 + size)) continue;
      const i0 = cell(minX, x0), i1 = cell(maxX, x0), j0 = cell(minZ, z0), j1 = cell(maxZ, z0);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          // own triangles: border cells reach out to everything beyond the chunk edge (the triangle may cross it);
          // a neighbour's triangle is clipped to the cell itself
          const lx = own && i === 0 ? -Infinity : x0 + i * GROUND_STEP, hx = own && i === n - 1 ? Infinity : x0 + (i + 1) * GROUND_STEP;
          const lz = own && j === 0 ? -Infinity : z0 + j * GROUND_STEP, hz = own && j === n - 1 ? Infinity : z0 + (j + 1) * GROUND_STEP;
          let lo = cellMin[j * n + i];
          for (const v of clipToBox(tri, lx, hx, lz, hz)) if (v[1] < lo) lo = v[1];
          cellMin[j * n + i] = lo;
        }
      }
    }
  }

  // grid points: lowest of the (up to 4) cells they touch
  const m = n + 1;
  const h = new Float64Array(m * m).fill(NaN);
  let filled = 0;
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < m; i++) {
      let lo = Infinity;
      for (let dj = -1; dj <= 0; dj++) {
        for (let di = -1; di <= 0; di++) {
          const ci = i + di, cj = j + dj;
          if (ci >= 0 && cj >= 0 && ci < n && cj < n && cellMin[cj * n + ci] < lo) lo = cellMin[cj * n + ci];
        }
      }
      if (lo < Infinity) {
        h[j * m + i] = lo - GROUND_DROP;
        filled++;
      }
    }
  }
  if (filled === 0) return null;
  // points far from any road: mean of the filled neighbours, ring by ring outwards
  while (filled < m * m) {
    const next: [number, number][] = [];
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < m; i++) {
        if (!Number.isNaN(h[j * m + i])) continue;
        let sum = 0, cnt = 0;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const a = i + di, b = j + dj;
          if (a >= 0 && b >= 0 && a < m && b < m && !Number.isNaN(h[b * m + a])) {
            sum += h[b * m + a];
            cnt++;
          }
        }
        if (cnt > 0) next.push([j * m + i, sum / cnt]);
      }
    }
    for (const [k, v] of next) h[k] = v;
    filled += next.length;
  }

  const pos: number[] = [];
  const ind: number[] = [];
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < m; i++) pos.push(x0 + i * GROUND_STEP - origin.x, h[j * m + i] - origin.y, z0 + j * GROUND_STEP - origin.z);
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      if (!open[j * n + i]) continue;
      const a = j * m + i, b = a + 1, c = a + m, d = c + 1;
      ind.push(a, c, b, b, c, d); // counter-clockwise seen from above: faces up
    }
  }
  // skirt along the four borders; `cells` = the grid cell inside each piece
  const ring: number[] = [];
  const cells: number[] = [];
  for (let i = 0; i < n; i++) { ring.push(i); cells.push(i); } // north edge, west to east
  for (let j = 0; j < n; j++) { ring.push(j * m + n); cells.push(j * n + n - 1); } // east edge
  for (let i = n; i > 0; i--) { ring.push(n * m + i); cells.push((n - 1) * n + i - 1); } // south edge, east to west
  for (let j = n; j > 0; j--) { ring.push(j * m); cells.push((j - 1) * n); } // west edge
  const first = pos.length / 3;
  for (const k of ring) pos.push(pos[k * 3], pos[k * 3 + 1] - SKIRT, pos[k * 3 + 2]);
  for (let r = 0; r < ring.length; r++) {
    if (!open[cells[r]]) continue;
    const a = ring[r], b = ring[(r + 1) % ring.length];
    const a2 = first + r, b2 = first + (r + 1) % ring.length;
    ind.push(a, a2, b, b, a2, b2, a, b, a2, b, b2, a2); // both faces: seen from either side
  }
  return { positions: new Float32Array(pos), indices: new Uint32Array(ind) };
}

/** Height of a built ground (its `positions`, chunk origin included) at `dx`, `dz` m from the chunk's corner; same triangles as drawn. */
export function groundHeight(positions: Float32Array, size: number, dx: number, dz: number): number {
  const n = Math.round(size / GROUND_STEP), m = n + 1;
  const i = Math.min(n - 1, Math.max(0, Math.floor(dx / GROUND_STEP))), j = Math.min(n - 1, Math.max(0, Math.floor(dz / GROUND_STEP)));
  const u = dx / GROUND_STEP - i, v = dz / GROUND_STEP - j;
  const h = (a: number, b: number): number => positions[(b * m + a) * 3 + 1];
  const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
  return u + v <= 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
}

/** Sutherland-Hodgman: the part of a polygon of [x, y, z] points inside lx <= x <= hx, lz <= z <= hz (y interpolated). */
function clipToBox(poly: number[][], lx: number, hx: number, lz: number, hz: number): number[][] {
  const clip = (pts: number[][], c: 0 | 2, lim: number, keepBelow: boolean): number[][] => {
    if (!Number.isFinite(lim)) return pts;
    const inside = (q: number[]) => (keepBelow ? q[c] <= lim : q[c] >= lim);
    const out: number[][] = [];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], b = pts[(k + 1) % pts.length];
      const ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) {
        const u = (lim - a[c]) / (b[c] - a[c]);
        out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
      }
    }
    return out;
  };
  let r = clip(poly, 0, lx, false);
  r = clip(r, 0, hx, true);
  r = clip(r, 2, lz, false);
  return clip(r, 2, hz, true);
}
