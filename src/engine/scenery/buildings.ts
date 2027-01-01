// OSM building extrusion and chunked merged meshes (Tasks P2-9).
// Pure geometry extrusion (`extrudeBuilding`, `buildBuildingChunkData`) works in Node without DOM.
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Group,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  ShapeUtils,
  SRGBColorSpace,
  Vector2,
} from 'three';

export interface BuildingInput {
  id: number;
  h?: number;
  minH?: number;
  /** Flat [x0, z0, x1, z1, ...] in local metres. */
  ring: number[];
  holes?: number[][];
  kind?: string;
  /** OSM `roof:shape`, `building:material`, `building:colour` (P14-F4-T1); absent in caches fetched before. */
  roofShape?: string;
  material?: string;
  colour?: string;
  /** Stands in a fine zone (a town centre), set when its cell is loaded (P14-F5-T7): there only low houses get a gable. */
  town?: boolean;
}

export interface ExtrudedGeometryData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
}

const RESIDENTIAL = new Set(['residential', 'house', 'apartments', 'detached', 'terrace', 'semidetached_house', 'bungalow', 'dormitory']);
export const COMMERCIAL = new Set(['commercial', 'retail', 'office', 'industrial', 'warehouse', 'hotel', 'supermarket', 'civic', 'public', 'hospital', 'university', 'school', 'transportation']);

/** Muted architectural palette picked deterministically by building id. */
const PALETTE = [
  0xc8c4bc, 0xb8b5ae, 0xa8aeb5, 0xc2b6a8,
  0xb2a599, 0x9fa8b0, 0xc9c2b8, 0xa99e93,
  0xb7bfc4, 0xbfb8ae,
];

const BURY_M = 2;
/** Height of one floor (m); the window texture and the facades (P13-F4) repeat per floor. */
export const FLOOR_H = 3.2;
const WIN_W = 3.0;

/**
 * The colour of an OSM `building:colour` value (`#rgb`, `#rrggbb` or a CSS name such as `light_grey`), in the same
 * (linear) numbers as `new Color(hex)`; null when it is not one (P14-F4-T1).
 */
export function parseBuildingColour(v: string | undefined): [number, number, number] | null {
  if (!v) return null;
  const s = v.trim().toLowerCase().replace(/[\s_-]/g, '');
  let hex: number | undefined;
  if (/^#?[0-9a-f]{6}$/.test(s)) hex = parseInt(s.replace('#', ''), 16);
  else if (/^#?[0-9a-f]{3}$/.test(s)) hex = parseInt(s.replace('#', '').split('').map((c) => c + c).join(''), 16);
  else if (s in Color.NAMES) hex = (Color.NAMES as Record<string, number>)[s];
  if (hex === undefined) return null;
  const c = new Color(hex);
  return [c.r, c.g, c.b];
}

/** Default height (m) when OSM height is missing (Tasks P2-7/P2-9). */
export function resolveBuildingHeight(b: Pick<BuildingInput, 'h' | 'kind'>): number {
  if (typeof b.h === 'number' && Number.isFinite(b.h) && b.h > 0) return b.h;
  const k = b.kind ?? 'yes';
  if (RESIDENTIAL.has(k)) return 7;
  if (COMMERCIAL.has(k)) return 12;
  return 9;
}

/** Signed area in (x east, z south). Positive = CW seen from above (+y). */
function ringSignedArea(r: number[]): number {
  let a = 0;
  const n = r.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    a += r[j * 2] * r[i * 2 + 1] - r[i * 2] * r[j * 2 + 1];
  }
  return a / 2;
}

/** The ring with positive signed area (`positive`) or negative; the input when it already is. */
export function orientRing(r: number[], positive: boolean): number[] {
  const area = ringSignedArea(r);
  if ((positive && area >= 0) || (!positive && area <= 0)) return r;
  const out = new Array<number>(r.length);
  const n = r.length / 2;
  for (let i = 0; i < n; i++) {
    const src = (n - 1 - i) * 2;
    out[i * 2] = r[src];
    out[i * 2 + 1] = r[src + 1];
  }
  return out;
}

/**
 * P14-F5-T1: the lowest ground under a footprint (flat ring x0, z0, ...): at its corners, along its walls and inside,
 * every `step` m; the step grows so that at most about 300 places are asked. Infinity when no place has ground.
 */
export function lowestGround(ring: number[], groundAt: (x: number, z: number) => number, step = 4): number {
  const n = ring.length >> 1;
  let low = Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, around = 0;
  const ask = (x: number, z: number): void => {
    const y = groundAt(x, z);
    if (y < low) low = y;
  };
  for (let i = 0; i < n; i++) {
    const ax = ring[i * 2], az = ring[i * 2 + 1], bx = ring[((i + 1) % n) * 2], bz = ring[((i + 1) % n) * 2 + 1];
    x0 = Math.min(x0, ax); x1 = Math.max(x1, ax); z0 = Math.min(z0, az); z1 = Math.max(z1, az);
    around += Math.hypot(bx - ax, bz - az);
  }
  if (n < 3) {
    for (let i = 0; i < n; i++) ask(ring[i * 2], ring[i * 2 + 1]);
    return low;
  }
  const s = Math.max(step, around / 150, Math.sqrt(((x1 - x0) * (z1 - z0)) / 150));
  for (let i = 0; i < n; i++) {
    const ax = ring[i * 2], az = ring[i * 2 + 1], bx = ring[((i + 1) % n) * 2], bz = ring[((i + 1) % n) * 2 + 1];
    const parts = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / s));
    for (let k = 0; k < parts; k++) ask(ax + ((bx - ax) * k) / parts, az + ((bz - az) * k) / parts);
  }
  for (let x = x0 + s / 2; x < x1; x += s) {
    for (let z = z0 + s / 2; z < z1; z += s) {
      let inside = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const az = ring[i * 2 + 1], bz = ring[j * 2 + 1];
        if ((az > z) !== (bz > z) && x < ring[i * 2] + ((z - az) / (bz - az)) * (ring[j * 2] - ring[i * 2])) inside = !inside;
      }
      if (inside) ask(x, z);
    }
  }
  return low;
}

function appendBuilding(
  b: BuildingInput,
  baseY: number,
  pos: number[],
  nor: number[],
  uvs: number[],
  col: number[],
  idx: number[],
  footY = baseY,
): void {
  if (b.ring.length < 6) return;
  const h = resolveBuildingHeight(b);
  const minH = typeof b.minH === 'number' && Number.isFinite(b.minH) && b.minH > 0 ? b.minH : 0;
  const yFoot = baseY + minH - (minH === 0 ? BURY_M : 0);
  // a building that stands on the ground reaches under the lowest ground below it (P14-F5-T1), not only under `baseY`
  const y0 = minH === 0 && footY < baseY ? footY - BURY_M : yFoot;
  const y1 = baseY + h;
  if (y1 <= y0 + 0.1) return;

  const c = new Color(PALETTE[Math.abs(b.id) % PALETTE.length]);
  const tagged = parseBuildingColour(b.colour);
  if (tagged) c.setRGB(tagged[0], tagged[1], tagged[2]);
  const rC = c.r, gC = c.g, bC = c.b;
  const roofShade = 0.85;

  const outer = orientRing(b.ring, true);
  const holes = (b.holes ?? []).filter((hr) => hr.length >= 6).map((hr) => orientRing(hr, false));

  // 1. Extrude walls for outer ring (area > 0 -> outward normal = (dz, 0, -dx)) and holes (area < 0 -> normal into hole)
  const addWallRing = (ring: number[]): void => {
    const n = ring.length / 2;
    // v = 0 at `yFoot`: the wall above it looks the same however far down its foot goes
    const vFoot = (y0 - yFoot) / FLOOR_H, vTop = (y1 - yFoot) / FLOOR_H;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = ring[i * 2], az = ring[i * 2 + 1];
      const bx = ring[j * 2], bz = ring[j * 2 + 1];
      const dx = bx - ax, dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) continue;
      // Outward normal: (0, 1, 0) x (dx, 0, dz) = (dz, 0, -dx) normalised
      const nx = dz / len, nz = -dx / len;
      const uSpan = len / WIN_W;
      const base = pos.length / 3;
      // a0, b0, b1, a1
      pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
      nor.push(nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz);
      uvs.push(0, vFoot, uSpan, vFoot, uSpan, vTop, 0, vTop);
      col.push(rC, gC, bC, rC, gC, bC, rC, gC, bC, rC, gC, bC);
      // (a0, a1, b0) and (b0, a1, b1): cross((a1-a0), (b0-a0)) = (dy*dz, 0, -dy*dx) = outward
      idx.push(base, base + 3, base + 1, base + 1, base + 3, base + 2);
    }
  };
  addWallRing(outer);
  for (const hr of holes) addWallRing(hr);

  // 2. Flat roof via ShapeUtils.triangulateShape
  const toVec2 = (ring: number[]) => {
    const out: Vector2[] = [];
    for (let i = 0; i < ring.length; i += 2) out.push(new Vector2(ring[i], ring[i + 1]));
    return out;
  };
  const outerV = toVec2(outer);
  const holeVs = holes.map(toVec2);
  const tris = ShapeUtils.triangulateShape(outerV, holeVs);
  const roofBase = pos.length / 3;
  const pushRoofVerts = (vs: Vector2[]) => {
    for (const v of vs) {
      pos.push(v.x, y1, v.y);
      nor.push(0, 1, 0);
      uvs.push(0, 0);
      col.push(rC * roofShade, gC * roofShade, bC * roofShade);
    }
  };
  pushRoofVerts(outerV);
  for (const hv of holeVs) pushRoofVerts(hv);

  for (const [i0, i1, i2] of tris) {
    const a = roofBase + i0, bV = roofBase + i1, cV = roofBase + i2;
    const ax = pos[a * 3], az = pos[a * 3 + 2];
    const bx = pos[bV * 3], bz = pos[bV * 3 + 2];
    const cx = pos[cV * 3], cz = pos[cV * 3 + 2];
    // y of (b - a) x (c - a) = (bz - az)*(cx - ax) - (bx - ax)*(cz - az)
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    if (ny >= 0) idx.push(a, bV, cV);
    else idx.push(a, cV, bV);
  }
}

/** Pure extrusion of a single building into vertex arrays (for unit tests). */
export function extrudeBuilding(b: BuildingInput, baseY = 0, footY = baseY): ExtrudedGeometryData {
  const pos: number[] = [], nor: number[] = [], uvs: number[] = [], col: number[] = [], idx: number[] = [];
  appendBuilding(b, baseY, pos, nor, uvs, col, idx, footY);
  return {
    positions: new Float32Array(pos),
    normals: new Float32Array(nor),
    uvs: new Float32Array(uvs),
    colors: new Float32Array(col),
    indices: new Uint32Array(idx),
  };
}

/**
 * Merges a list of buildings into one BufferGeometry payload (pure, testable in Node). `footYOf` (P14-F5-T1): the lowest
 * ground under a building, where that is lower than `baseYOf`: its walls reach under it; the roof stays on `baseYOf`.
 */
export function buildBuildingChunkData(
  list: BuildingInput[],
  baseYOf: (b: BuildingInput) => number,
  footYOf?: (b: BuildingInput) => number,
): ExtrudedGeometryData {
  const pos: number[] = [], nor: number[] = [], uvs: number[] = [], col: number[] = [], idx: number[] = [];
  for (const b of list) appendBuilding(b, baseYOf(b), pos, nor, uvs, col, idx, footYOf?.(b));
  return {
    positions: new Float32Array(pos),
    normals: new Float32Array(nor),
    uvs: new Float32Array(uvs),
    colors: new Float32Array(col),
    indices: new Uint32Array(idx),
  };
}

let cachedWindowTex: CanvasTexture | null = null;
/** Procedural window-grid texture repeated per floor on tall buildings (> 25 m). */
function windowTexture(): CanvasTexture {
  if (cachedWindowTex) return cachedWindowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e5e5e5';
  g.fillRect(0, 0, 64, 64);
  // Two glass panes per cell with thin mullions
  g.fillStyle = '#4c5f73';
  g.fillRect(6, 10, 22, 38);
  g.fillRect(36, 10, 22, 38);
  g.fillStyle = '#6b8299';
  g.fillRect(8, 12, 18, 14);
  g.fillRect(38, 12, 18, 14);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.needsUpdate = true;
  cachedWindowTex = tex;
  return tex;
}

function toMesh(data: ExtrudedGeometryData, textured: boolean): Mesh | null {
  if (data.indices.length === 0) return null;
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(data.positions, 3));
  geo.setAttribute('normal', new BufferAttribute(data.normals, 3));
  geo.setAttribute('uv', new BufferAttribute(data.uvs, 2));
  geo.setAttribute('color', new BufferAttribute(data.colors, 3));
  geo.setIndex(new BufferAttribute(data.indices, 1));
  const mat = new MeshLambertMaterial({
    vertexColors: true,
    map: textured ? windowTexture() : null,
  });
  return new Mesh(geo, mat);
}

export interface BuildingCellChunk {
  group: Group;
  /** Low buildings (<= 30 m): drawn within 2 km. */
  low: { mesh: Mesh | null; count: number };
  /** Mid-rise (30..80 m): drawn within 6 km. */
  mid: { mesh: Mesh | null; count: number };
  /** High-rise (> 80 m): drawn across the city. */
  high: { mesh: Mesh | null; count: number };
  dispose(): void;
}

/** Builds up to 3 LOD-tiered merged meshes (low <= 30 m, mid 30..80 m, high > 80 m) for one building cell. */
export function createBuildingCellChunk(
  list: BuildingInput[],
  baseYOf: (b: BuildingInput) => number,
  footYOf?: (b: BuildingInput) => number,
): BuildingCellChunk {
  const lowPlain: BuildingInput[] = [];
  const lowTall: BuildingInput[] = [];
  const midList: BuildingInput[] = [];
  const highList: BuildingInput[] = [];

  for (const b of list) {
    const h = resolveBuildingHeight(b);
    if (h > 80) highList.push(b);
    else if (h > 30) midList.push(b);
    else if (h > 25) lowTall.push(b);
    else lowPlain.push(b);
  }

  const group = new Group();
  const disposables: { dispose(): void }[] = [];
  const make = (items: BuildingInput[], textured: boolean): Mesh | null => {
    const m = toMesh(buildBuildingChunkData(items, baseYOf, footYOf), textured);
    if (m) {
      group.add(m);
      disposables.push(m.geometry, m.material as MeshLambertMaterial);
    }
    return m;
  };

  // Combine lowPlain and lowTall into low tier (lowTall uses window texture as a child of lowGroup if present)
  const lowMesh = make(lowPlain, false);
  const lowTallMesh = make(lowTall, true);
  if (lowMesh && lowTallMesh) {
    group.remove(lowTallMesh);
    lowMesh.add(lowTallMesh);
  }
  const midMesh = make(midList, true);
  const highMesh = make(highList, true);

  return {
    group,
    low: { mesh: lowMesh ?? lowTallMesh, count: lowPlain.length + lowTall.length },
    mid: { mesh: midMesh, count: midList.length },
    high: { mesh: highMesh, count: highList.length },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
