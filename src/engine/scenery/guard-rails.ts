// P10-F10-T2: steel guard rails and concrete barriers beside roads. Visual only: the corridor's walls stop the car there.
import { BoxGeometry, BufferGeometry, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Vector3 } from 'three';
import type { Vec3 } from '../sim';
import type { RoadEdge, RoadGraph } from '../world';

export type BarrierKind = 'steel' | 'concrete';
/** One straight piece at road height, from `a` to `b`. */
export interface BarrierPiece { kind: BarrierKind; a: Vec3; b: Vec3 }

/** Real OSM barrier polyline in local metres (`y` ignored; snapped to nearest road height, P10-F10-T6). */
export interface BarrierPolyline { kind: BarrierKind; points: readonly Vec3[] }

/** Optional OSM barrier polylines overriding `rule` inside `covered` (P10-F10-T6). */
export interface BarrierOsmOptions {
  polylines: readonly BarrierPolyline[];
  /** True where OSM barriers replace `rule` (rule-based barriers are skipped on edges there). */
  covered?: (x: number, z: number) => boolean;
}

/** What stands `offset` m outside the road edge on one side (+1 = right of the edge's direction); null = nothing. */
export type BarrierRule = (e: RoadEdge, side: 1 | -1) => { kind: BarrierKind; offset: number; bendsOnly: boolean } | null;

export interface BarrierFinder {
  /** The pieces within `radius` m of `p`, nearest first, at most `max`. */
  near(p: Vec3, radius: number, max: number): BarrierPiece[];
}

const PIECE = 4; // m
const BEND_LOOK = 25; // m; a bend is judged by the turn between this far behind and ahead
const BEND_TURN = 0.22; // rad over 50 m: a radius under about 230 m
const BEND_RUN = 6; // pieces; a shorter rail on a bend is left out
const MOUTH = 3; // m beside a piece that must be free of other roads, so no rail closes a side road
const OSM_CELL = 400; // m, spatial grid cell for OSM barrier polylines

/** Road height interpolated along the nearest segment of `edge` to `(x, z)`. */
function roadHeightOn(edge: RoadEdge, x: number, z: number): number {
  let bestD2 = Infinity, bestY = edge.points[0]?.y ?? 0;
  for (let i = 1; i < edge.points.length; i++) {
    const a = edge.points[i - 1], b = edge.points[i];
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    const ex = x - a.x - t * dx, ez = z - a.z - t * dz;
    const d2 = ex * ex + ez * ez;
    if (d2 < bestD2) { bestD2 = d2; bestY = a.y + t * (b.y - a.y); }
  }
  return bestY;
}

/** True when horizontal segment `a`–`b` crosses a road edge at roughly the same elevation. */
function crossesEdge(a: Vec3, b: Vec3, e: RoadEdge): boolean {
  const y = (a.y + b.y) / 2;
  const side = (ax: number, az: number, bx: number, bz: number, x: number, z: number): number =>
    Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax));
  for (let k = 1; k < e.points.length; k++) {
    const p = e.points[k - 1], q = e.points[k];
    if (Math.abs((p.y + q.y) / 2 - y) > 3) continue;
    if (side(p.x, p.z, q.x, q.z, a.x, a.z) * side(p.x, p.z, q.x, q.z, b.x, b.z) < 0
      && side(a.x, a.z, b.x, b.z, p.x, p.z) * side(a.x, a.z, b.x, b.z, q.x, q.z) < 0) return true;
  }
  return false;
}

/** Finds barrier places along roads. Each edge is cut into pieces once; only edges near the player are looked at. */
export function createBarrierFinder(graph: RoadGraph, rule: BarrierRule, onRoad: (p: Vec3) => boolean, osm?: BarrierOsmOptions): BarrierFinder {
  const made = new Map<number, (BarrierPiece & { x: number; z: number; free: boolean | null; nx: number; nz: number })[]>();

  // Spatial grid of OSM polyline indices (built once in O(total vertices), cut into 4 m pieces lazily per polyline).
  const osmGrid = new Map<string, number[]>();
  const osmPieces = new Map<number, (BarrierPiece & { x: number; z: number; free: boolean | null })[]>();
  if (osm) {
    osm.polylines.forEach((poly, idx) => {
      if (poly.points.length < 2) return;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const p of poly.points) {
        if (p.x < x0) x0 = p.x;
        if (p.x > x1) x1 = p.x;
        if (p.z < z0) z0 = p.z;
        if (p.z > z1) z1 = p.z;
      }
      for (let cx = Math.floor(x0 / OSM_CELL); cx <= Math.floor(x1 / OSM_CELL); cx++) {
        for (let cz = Math.floor(z0 / OSM_CELL); cz <= Math.floor(z1 / OSM_CELL); cz++) {
          const key = `${cx},${cz}`;
          let list = osmGrid.get(key);
          if (!list) osmGrid.set(key, (list = []));
          list.push(idx);
        }
      }
    });
  }

  const osmPiecesOf = (idx: number) => {
    let out = osmPieces.get(idx);
    if (out) return out;
    out = [];
    osmPieces.set(idx, out);
    const poly = osm!.polylines[idx];
    const pts = poly.points;
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    if (total < 1) return out;
    const n = Math.max(1, Math.ceil(total / PIECE)), step = total / n;
    const line: Vec3[] = [];
    let s = 0, k = 1;
    for (let m = 0; m <= n; m++) {
      const want = Math.min(m * step, total);
      let len = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
      while (k < pts.length - 1 && s + len < want) {
        s += len;
        k++;
        len = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
      }
      const t = len === 0 ? 0 : Math.min(1, (want - s) / len), a = pts[k - 1], b = pts[k];
      const x = a.x + t * (b.x - a.x), z = a.z + t * (b.z - a.z);
      const { edge } = graph.nearestEdge({ x, y: 0, z }, { planar: true });
      line.push({ x, y: roadHeightOn(edge, x, z), z });
    }
    for (let i = 0; i < n; i++) {
      const a = line[i], b = line[i + 1];
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      if (osm!.covered && !osm!.covered(mx, mz)) continue;
      out.push({ kind: poly.kind, a, b, x: mx, z: mz, free: null });
    }
    return out;
  };

  const piecesOf = (e: RoadEdge) => {
    let out = made.get(e.id);
    if (out) return out;
    out = [];
    made.set(e.id, out);
    const rules = ([1, -1] as const).map((side) => ({ side, r: rule(e, side) })).filter((k) => k.r);
    if (!rules.length || e.length < PIECE) return out;
    // the line at even steps: position and direction
    const n = Math.max(1, Math.round(e.length / PIECE)), step = e.length / n;
    const line: Vec3[] = [];
    let s = 0, k = 1;
    for (let m = 0; m <= n; m++) {
      const want = Math.min(m * step, e.length);
      let len = Math.hypot(e.points[k].x - e.points[k - 1].x, e.points[k].z - e.points[k - 1].z);
      while (k < e.points.length - 1 && s + len < want) {
        s += len;
        k++;
        len = Math.hypot(e.points[k].x - e.points[k - 1].x, e.points[k].z - e.points[k - 1].z);
      }
      const t = len === 0 ? 0 : Math.min(1, (want - s) / len), a = e.points[k - 1], b = e.points[k];
      line.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), z: a.z + t * (b.z - a.z) });
    }
    const dir = (i: number, j: number): [number, number] => {
      const a = line[Math.max(0, i)], b = line[Math.min(n, j)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return [(b.x - a.x) / l, (b.z - a.z) / l];
    };
    const look = Math.max(1, Math.round(BEND_LOOK / step));
    for (const { side, r } of rules) {
      const d = side * (e.width / 2 + r!.offset);
      // right of the direction (dx, dz) is (-dz, dx): x = east, z = south
      const at = line.map((p, i) => { const [x, z] = dir(i - 1, i + 1); return { x: p.x - z * d, y: p.y, z: p.z + x * d }; });
      let run: typeof out = [];
      const end = (): void => { if (!r!.bendsOnly || run.length >= BEND_RUN) out!.push(...run); run = []; };
      for (let i = 0; i < n; i++) {
        if (r!.bendsOnly) {
          const [ax, az] = dir(i - look, i), [bx, bz] = dir(i + 1, i + 1 + look);
          const turn = Math.asin(Math.max(-1, Math.min(1, ax * bz - az * bx))); // > 0: to the right
          if (i + 1 >= n || turn * -side < BEND_TURN) { end(); continue; } // the rail stands on the outer side
        }
        const a = at[i], b = at[i + 1], [x, z] = dir(i, i + 1);
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
        if (osm?.covered?.(mx, mz)) { end(); continue; }
        run.push({ kind: r!.kind, a, b, x: mx, z: mz, free: null, nx: -z * side, nz: x * side });
      }
      end();
    }
    return out;
  };

  return {
    near(p, radius, max) {
      const found: { piece: BarrierPiece; d2: number }[] = [];
      const r2 = radius * radius;
      for (const e of graph.edgesNear(p.x - radius, p.z - radius, p.x + radius, p.z + radius)) {
        for (const q of piecesOf(e)) {
          const d2 = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
          if (d2 > r2) continue;
          q.free ??= ![q.a, q.b, { x: q.x, y: (q.a.y + q.b.y) / 2, z: q.z }].some((c) => onRoad(c) || onRoad({ x: c.x + q.nx * MOUTH, y: c.y, z: c.z + q.nz * MOUTH }));
          if (q.free) found.push({ piece: q, d2 });
        }
      }
      if (osmGrid.size > 0) {
        const seen = new Set<number>();
        for (let cx = Math.floor((p.x - radius) / OSM_CELL); cx <= Math.floor((p.x + radius) / OSM_CELL); cx++) {
          for (let cz = Math.floor((p.z - radius) / OSM_CELL); cz <= Math.floor((p.z + radius) / OSM_CELL); cz++) {
            const list = osmGrid.get(`${cx},${cz}`);
            if (!list) continue;
            for (const idx of list) {
              if (seen.has(idx)) continue;
              seen.add(idx);
              for (const q of osmPiecesOf(idx)) {
                const d2 = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
                if (d2 > r2) continue;
                if (q.free === null) {
                  const mid = { x: q.x, y: (q.a.y + q.b.y) / 2, z: q.z };
                  q.free = ![q.a, q.b, mid].some((c) => onRoad(c))
                    && !graph.edgesNear(q.x - 5, q.z - 5, q.x + 5, q.z + 5).some((e) => crossesEdge(q.a, q.b, e));
                }
                if (q.free) found.push({ piece: q, d2 });
              }
            }
          }
        }
      }
      return found.sort((a, b) => a.d2 - b.d2).slice(0, max).map((f) => f.piece);
    },
  };
}

export interface BarrierLayer {
  readonly group: Group;
  update(focus: Vec3): void;
  dispose(): void;
}

const MAX_PIECES = 4000;
const RADIUS = 380; // m
const REBUILD_M = 20;

/** A box whose bottom is `y0` above the road, length 1 along z (scaled to the piece). */
const bar = (w: number, h: number, y0: number): BufferGeometry => new BoxGeometry(w, h, 1).translate(0, y0 + h / 2, 0);

/** Draws the nearest pieces in 3 draw calls: steel beam, post, concrete. */
export function createBarrierLayer(finder: BarrierFinder): BarrierLayer {
  const group = new Group();
  group.name = 'guard-rails';
  const steel = new MeshLambertMaterial({ color: 0xa9b0b5 }), concrete = new MeshLambertMaterial({ color: 0xb3b0a8 });
  const parts = {
    beam: new InstancedMesh(bar(0.09, 0.31, 0.45), steel, MAX_PIECES),
    post: new InstancedMesh(bar(0.14, 1.1, -0.4), new MeshLambertMaterial({ color: 0x6b5a45 }), MAX_PIECES),
    concrete: new InstancedMesh(bar(0.3, 1.1, -0.28), concrete, MAX_PIECES),
  };
  for (const [name, m] of Object.entries(parts)) {
    m.name = name;
    m.count = 0;
    m.frustumCulled = false;
    group.add(m);
  }
  let last: Vec3 | null = null;
  const mat = new Matrix4(), along = new Vector3(), across = new Vector3(), up = new Vector3(0, 1, 0);
  return {
    group,
    update(focus) {
      if (last && Math.hypot(focus.x - last.x, focus.z - last.z) < REBUILD_M) return;
      last = { ...focus };
      group.position.set(focus.x, focus.y, focus.z); // instances stay near 0: 32-bit matrices lose centimetres far out
      const n = { steel: 0, concrete: 0 };
      for (const { kind, a, b } of finder.near(focus, RADIUS, MAX_PIECES)) {
        const x = (a.x + b.x) / 2 - focus.x, y = (a.y + b.y) / 2 - focus.y, z = (a.z + b.z) / 2 - focus.z;
        along.set(b.x - a.x, b.y - a.y, b.z - a.z); // carries the length
        across.set(along.z, 0, -along.x).normalize();
        mat.makeBasis(across, up, along).setPosition(x, y, z);
        if (kind === 'concrete') { parts.concrete.setMatrixAt(n.concrete++, mat); continue; }
        parts.beam.setMatrixAt(n.steel, mat);
        along.normalize().multiplyScalar(0.14);
        parts.post.setMatrixAt(n.steel++, mat.makeBasis(across, up, along).setPosition(x, y, z));
      }
      parts.beam.count = parts.post.count = n.steel;
      parts.concrete.count = n.concrete;
      for (const m of Object.values(parts)) m.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const m of Object.values(parts)) {
        m.geometry.dispose();
        (m.material as MeshLambertMaterial).dispose();
        m.dispose();
      }
    },
  };
}
