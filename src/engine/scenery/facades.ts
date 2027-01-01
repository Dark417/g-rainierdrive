// Facades for buildings near the player (P13-F4-T1, card S5 = A: rules only, no new data).
// Pure geometry (`facadeStyle`, `buildFacadeData`, `createFacadeBuilder`) works in Node without DOM; the material
// (`createFacadeMaterial`) needs a canvas and is made only in the browser.
//
// The wall of `buildings.ts` keeps its place: every part is a closed band or box drawn in front of it, at most
// FACADE_MAX_DEPTH deep (measured square to its own wall), whose open side lies flat on the wall. Bands run round the
// outer ring only (courtyard walls stay plain); their corners are mitred, so neighbouring pieces share their edges.
import { BufferAttribute, BufferGeometry, CanvasTexture, Mesh, MeshBasicMaterial, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace, type Group, type Material } from 'three';
import { tagShadows } from '../render';
import { COMMERCIAL, FLOOR_H, orientRing, parseBuildingColour, resolveBuildingHeight, type BuildingInput, type ExtrudedGeometryData } from './buildings';

export type FacadeStyle = 'glass' | 'brick' | 'wood' | 'warehouse';
export const FACADE_STYLES: readonly FacadeStyle[] = ['glass', 'brick', 'wood', 'warehouse'];

/** No part stands further than this in front of its wall (m). */
export const FACADE_MAX_DEPTH = 0.3;
/** Buildings within this distance of the player get facades (m); farther away the plain boxes stay. */
export const FACADE_RADIUS_M = 600;

const HOUSES = new Set(['house', 'detached', 'terrace', 'semidetached_house', 'bungalow', 'residential', 'cabin', 'hut']);
const SHEDS = new Set(['industrial', 'warehouse', 'garage', 'garages', 'shed', 'hangar', 'barn', 'farm_auxiliary', 'storage_tank', 'service', 'manufacture']);
const SHOPS = new Set(['commercial', 'retail', 'office', 'hotel', 'supermarket', 'yes', 'mixed_use', 'apartments', 'civic', 'public']);

/** OSM `building:material` values that name a style (P14-F4-T1); any other value keeps the rule below. */
const MATERIAL_STYLE: Record<string, FacadeStyle> = {
  glass: 'glass', brick: 'brick', wood: 'wood', timber_framing: 'wood', metal: 'warehouse', steel: 'warehouse', metal_plates: 'warehouse',
};

/**
 * Style by `material` when the tag names one, else by kind, height and id (deterministic): towers are glass, sheds
 * warehouses, low houses wood, the rest brick.
 */
export function facadeStyle(b: Pick<BuildingInput, 'id' | 'h' | 'kind' | 'material'>): FacadeStyle {
  const byTag = b.material ? MATERIAL_STYLE[b.material] : undefined;
  if (byTag) return byTag;
  const h = resolveBuildingHeight(b);
  const k = b.kind ?? 'yes';
  if (SHEDS.has(k)) return 'warehouse';
  if (h > 30) return 'glass';
  if (k === 'office' && h > 18) return 'glass';
  if (HOUSES.has(k) && h <= 12) return 'wood';
  // An untagged low building is a house or a brick block, half and half by id.
  if (k === 'yes' && h <= 9) return Math.abs(b.id) % 2 === 0 ? 'wood' : 'brick';
  return 'brick';
}

interface StyleSpec {
  /** Wall tint of the window skin (multiplies the texture). */
  skin: [number, number, number];
  /** Width of one window bay along the wall (m). */
  bay: number;
  /** Depth of the window skin in front of the wall (m); 0 = no skin. */
  skinD: number;
  /** Shop fronts on the ground floor of these kinds. */
  shop: boolean;
  shopD: number;
  shopTint: [number, number, number];
  /** Roof edge: depth, height, colour. */
  edgeD: number;
  edgeH: number;
  edge: [number, number, number];
  door: [number, number, number];
  doorW: number;
  doorH: number;
}

const STYLES: Record<FacadeStyle, StyleSpec> = {
  glass: { skin: [0.62, 0.72, 0.82], bay: 1.6, skinD: 0.04, shop: true, shopD: 0.14, shopTint: [0.42, 0.5, 0.58], edgeD: 0.16, edgeH: 0.6, edge: [0.55, 0.58, 0.62], door: [0.16, 0.2, 0.24], doorW: 2.4, doorH: 2.8 },
  brick: { skin: [0.66, 0.42, 0.33], bay: 3.0, skinD: 0.04, shop: true, shopD: 0.16, shopTint: [0.36, 0.33, 0.3], edgeD: 0.3, edgeH: 0.55, edge: [0.78, 0.74, 0.66], door: [0.28, 0.18, 0.12], doorW: 1.4, doorH: 2.4 },
  wood: { skin: [0.86, 0.82, 0.72], bay: 4.0, skinD: 0.03, shop: false, shopD: 0, shopTint: [0, 0, 0], edgeD: 0.3, edgeH: 0.25, edge: [0.94, 0.93, 0.9], door: [0.35, 0.22, 0.14], doorW: 1.0, doorH: 2.1 },
  warehouse: { skin: [0, 0, 0], bay: 0, skinD: 0, shop: false, shopD: 0, shopTint: [0, 0, 0], edgeD: 0.2, edgeH: 0.4, edge: [0.5, 0.52, 0.53], door: [0.38, 0.4, 0.42], doorW: 4.0, doorH: 4.0 },
};

/** Shop front height above the ground (m): one floor. */
const SHOP_H = FLOOR_H;
/** The door box stands this much further out than the band it is set in. */
const DOOR_PROUD = 0.06;
const MITRE_LIMIT = 2.5;
/** uv of a texel that is plain wall (white) in the facade texture: parts without windows sample it. */
const PLAIN_U = 0.03, PLAIN_V = 0.5;

interface Buffers { pos: number[]; nor: number[]; uvs: number[]; col: number[]; idx: number[] }

/** Pushes a planar quad p0..p3 (in order round it), wound so that its front faces `n`. */
function quad(B: Buffers, p: number[][], n: number[], c: number[], uv?: number[][]): void {
  // Drop quads of no area (a mitre squeezed to the wall): their edges coincide with neighbours'.
  const ax = p[2][0] - p[0][0], ay = p[2][1] - p[0][1], az = p[2][2] - p[0][2];
  const bx = p[3][0] - p[1][0], by = p[3][1] - p[1][1], bz = p[3][2] - p[1][2];
  const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
  const area2 = Math.hypot(cx, cy, cz);
  if (area2 < 1e-6) return;
  const base = B.pos.length / 3;
  for (let i = 0; i < 4; i++) {
    B.pos.push(p[i][0], p[i][1], p[i][2]);
    B.nor.push(n[0], n[1], n[2]);
    const t = uv ? uv[i] : [PLAIN_U, PLAIN_V];
    B.uvs.push(t[0], t[1]);
    B.col.push(c[0], c[1], c[2]);
  }
  // Geometric normal of (p0, p1, p2): front face is counter-clockwise seen from where it points.
  const e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]];
  const e2 = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
  const g = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const front = g[0] * n[0] + g[1] * n[1] + g[2] * n[2] >= 0;
  if (front) B.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  else B.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
}

/** Drops repeated and straight-through corners (deviation under 1 cm): the ring stays on the wall. */
function cleanRing(r: number[]): number[] {
  let pts: number[][] = [];
  for (let i = 0; i < r.length; i += 2) pts.push([r[i], r[i + 1]]);
  for (let pass = 0; pass < 3; pass++) {
    const out: number[][] = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = out.length ? out[out.length - 1] : pts[(i + n - 1) % n];
      const p = pts[i], b = pts[(i + 1) % n];
      if (Math.hypot(p[0] - a[0], p[1] - a[1]) < 0.01) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      if (L > 1e-6) {
        const off = Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / L;
        const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (L * L);
        if (off < 0.01 && t > 0 && t < 1) continue;
      }
      out.push(p);
    }
    if (out.length === pts.length) break;
    pts = out;
  }
  if (pts.length >= 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.01) pts.pop();
  return pts.flat();
}

/** Outward normals of the ring's edges (ring with positive signed area, as `buildings.ts` extrudes it). */
function edgeNormals(r: number[]): number[][] {
  const n = r.length / 2, out: number[][] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const dx = r[j * 2] - r[i * 2], dz = r[j * 2 + 1] - r[i * 2 + 1];
    const L = Math.hypot(dx, dz) || 1;
    out.push([dz / L, -dx / L]);
  }
  return out;
}

/**
 * The ring moved out by `d`: mitred corners, the mitre at most MITRE_LIMIT x d long, and squeezed back towards the
 * wall where it would turn a short edge round (concave corners with short edges). Returns a copy of `r` for d = 0.
 */
function offsetRing(r: number[], nrm: number[][], d: number): number[] {
  const n = r.length / 2;
  const m: number[][] = [];
  for (let i = 0; i < n; i++) {
    const n0 = nrm[(i + n - 1) % n], n1 = nrm[i];
    let mx = n0[0] + n1[0], mz = n0[1] + n1[1];
    const ml = Math.hypot(mx, mz);
    if (ml < 1e-6) { m.push([n1[0] * d, n1[1] * d]); continue; }
    mx /= ml; mz /= ml;
    const c = Math.max(mx * n1[0] + mz * n1[1], 1 / MITRE_LIMIT);
    m.push([mx * d / c, mz * d / c]);
  }
  // Squeeze mitres that would reverse an edge (keep at least 20 % of its length, same direction).
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const tx = r[j * 2] - r[i * 2], tz = r[j * 2 + 1] - r[i * 2 + 1];
      const L2 = tx * tx + tz * tz;
      const ox = tx + m[j][0] - m[i][0], oz = tz + m[j][1] - m[i][1];
      if (ox * tx + oz * tz >= 0.2 * L2) continue;
      const k = pass < 3 ? 0.5 : 0;
      m[i] = [m[i][0] * k, m[i][1] * k];
      m[j] = [m[j][0] * k, m[j][1] * k];
      changed = true;
    }
    if (!changed) break;
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(r[i * 2] + m[i][0], r[i * 2 + 1] + m[i][1]);
  return out;
}

/**
 * A closed band from y0 to y1 round the ring, `d` in front of the wall: the outer face, a top and a bottom. Its open
 * side lies on the wall. `uvOf(i, along0, along1)` gives the outer face's uv (window bays), plain otherwise.
 */
function band(
  B: Buffers, r: number[], nrm: number[][], d: number, y0: number, y1: number, c: number[],
  uvOf?: (along0: number, along1: number) => number[][],
): void {
  if (d <= 0 || y1 <= y0 + 0.01) return;
  const o = offsetRing(r, nrm, d);
  const n = r.length / 2;
  let along = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1];
    const oax = o[i * 2], oaz = o[i * 2 + 1], obx = o[j * 2], obz = o[j * 2 + 1];
    const L = Math.hypot(bx - ax, bz - az);
    const nv = [nrm[i][0], 0, nrm[i][1]];
    quad(B, [[oax, y0, oaz], [obx, y0, obz], [obx, y1, obz], [oax, y1, oaz]], nv, c, uvOf?.(along, along + L));
    quad(B, [[ax, y1, az], [bx, y1, bz], [obx, y1, obz], [oax, y1, oaz]], [0, 1, 0], c);
    quad(B, [[ax, y0, az], [bx, y0, bz], [obx, y0, obz], [oax, y0, oaz]], [0, -1, 0], c);
    along += L;
  }
}

/** A closed box on the wall of edge i, centred on the edge: width w, from y0 to y1, d deep. */
function wallBox(B: Buffers, r: number[], nrm: number[][], i: number, w: number, d: number, y0: number, y1: number, c: number[]): void {
  const n = r.length / 2, j = (i + 1) % n;
  const ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1];
  const L = Math.hypot(bx - ax, bz - az);
  if (L < w + 1) return;
  const tx = (bx - ax) / L, tz = (bz - az) / L;
  const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  const [nx, nz] = nrm[i];
  const p0 = [mx - tx * w / 2, mz - tz * w / 2], p1 = [mx + tx * w / 2, mz + tz * w / 2];
  const q0 = [p0[0] + nx * d, p0[1] + nz * d], q1 = [p1[0] + nx * d, p1[1] + nz * d];
  quad(B, [[q0[0], y0, q0[1]], [q1[0], y0, q1[1]], [q1[0], y1, q1[1]], [q0[0], y1, q0[1]]], [nx, 0, nz], c);
  quad(B, [[p0[0], y1, p0[1]], [p1[0], y1, p1[1]], [q1[0], y1, q1[1]], [q0[0], y1, q0[1]]], [0, 1, 0], c);
  quad(B, [[p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [q1[0], y0, q1[1]], [q0[0], y0, q0[1]]], [0, -1, 0], c);
  quad(B, [[p0[0], y0, p0[1]], [q0[0], y0, q0[1]], [q0[0], y1, q0[1]], [p0[0], y1, p0[1]]], [-tx, 0, -tz], c);
  quad(B, [[p1[0], y0, p1[1]], [q1[0], y0, q1[1]], [q1[0], y1, q1[1]], [p1[0], y1, p1[1]]], [tx, 0, tz], c);
}

/** Appends the facade parts of one building (outer ring only) at ground height `baseY`. */
export function appendFacade(b: BuildingInput, baseY: number, B: Buffers): void {
  if (b.ring.length < 6) return;
  const h = resolveBuildingHeight(b);
  const minH = typeof b.minH === 'number' && Number.isFinite(b.minH) && b.minH > 0 ? b.minH : 0;
  if (h - minH < 2.5) return;
  const r = cleanRing(orientRing(b.ring, true));
  if (r.length < 6) return;
  const nrm = edgeNormals(r);
  const style = facadeStyle(b);
  const S = STYLES[style];
  const yBase = baseY + minH, yTop = baseY + h;
  const onGround = minH === 0;
  const yEdge = yTop - S.edgeH;

  // Ground floor: shop fronts on shop kinds, else the skin starts at the ground.
  const shop = onGround && S.shop && SHOPS.has(b.kind ?? 'yes') && yEdge - yBase > SHOP_H + 1;
  const ySkin = shop ? yBase + SHOP_H : yBase;
  if (shop) {
    band(B, r, nrm, S.shopD, yBase, ySkin, S.shopTint, (a0, a1) => {
      const bay = 4.0;
      return [[a0 / bay, 0], [a1 / bay, 0], [a1 / bay, 1], [a0 / bay, 1]];
    });
  }
  if (S.skinD > 0 && yEdge > ySkin + 0.5) {
    const v0 = (ySkin - yBase) / FLOOR_H, v1 = (yEdge - yBase) / FLOOR_H;
    band(B, r, nrm, S.skinD, ySkin, yEdge, parseBuildingColour(b.colour) ?? S.skin, (a0, a1) => [[a0 / S.bay, v0], [a1 / S.bay, v0], [a1 / S.bay, v1], [a0 / S.bay, v1]]);
  }
  band(B, r, nrm, S.edgeD, yEdge, yTop, S.edge);
  if (gableRing(b)) appendGable(B, r, yTop);

  // One door on the longest wall, standing a little proud of whatever band it is set in.
  if (onGround) {
    let best = -1, bestL = 0;
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const L = Math.hypot(r[j * 2] - r[i * 2], r[j * 2 + 1] - r[i * 2 + 1]);
      if (L > bestL) { bestL = L; best = i; }
    }
    const doorH = Math.min(S.doorH, ySkin > yBase ? SHOP_H - 0.2 : yEdge - yBase - 0.3);
    const inBand = shop ? S.shopD : S.skinD;
    const d = Math.min(FACADE_MAX_DEPTH, inBand + DOOR_PROUD);
    if (best >= 0 && doorH > 1.8) wallBox(B, r, nrm, best, S.doorW, d, yBase, yBase + doorH, S.door);
  }
}

/** Share of a building's windows that are lit at night (P14-F5-T4). */
export const LIT_SHARE = 0.3;
/** A lit pane stands this far (m) in front of the window skin. */
const LIT_PROUD = 0.03;
/** The pane inside one window bay of the facade texture, as shares of the bay and of the floor (see `facadeTexture`). */
const PANE = { u0: 12 / 64, u1: 52 / 64, v0: 14 / 64, v1: 52 / 64 };

/** 0..1 from a building's id and a window's place (bay round the ring, floor): the same window every time. */
export function litRoll(id: number, bay: number, floor: number): number {
  let k = Math.imul(id | 0, 374761393) ^ Math.imul(bay, 668265263) ^ Math.imul(floor, 2246822519);
  k = Math.imul(k ^ (k >>> 13), 1274126177);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
}

export interface LitBuffers { pos: number[]; idx: number[] }

/**
 * P14-F5-T4: the panes of `b` that are lit at night, as quads just in front of its window skin (positions only: they
 * glow in one colour). A window is a whole bay of the skin on one wall; LIT_SHARE of them are lit, chosen by the
 * building's id. Returns how many windows the building has and how many are lit.
 */
export function appendLitWindows(b: BuildingInput, baseY: number, L: LitBuffers): { windows: number; lit: number } {
  const none = { windows: 0, lit: 0 };
  if (b.ring.length < 6) return none;
  const h = resolveBuildingHeight(b);
  const minH = typeof b.minH === 'number' && Number.isFinite(b.minH) && b.minH > 0 ? b.minH : 0;
  if (h - minH < 2.5) return none;
  const r = cleanRing(orientRing(b.ring, true));
  if (r.length < 6) return none;
  const S = STYLES[facadeStyle(b)];
  // the window skin, as `appendFacade` lays it
  const yBase = baseY + minH, yEdge = baseY + h - S.edgeH;
  const shop = minH === 0 && S.shop && SHOPS.has(b.kind ?? 'yes') && yEdge - yBase > SHOP_H + 1;
  const ySkin = shop ? yBase + SHOP_H : yBase;
  if (S.skinD <= 0 || yEdge <= ySkin + 0.5) return none;
  const nrm = edgeNormals(r);
  const n = r.length / 2, d = S.skinD + LIT_PROUD;
  let along = 0, windows = 0, lit = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = r[i * 2], az = r[i * 2 + 1], len = Math.hypot(r[j * 2] - ax, r[j * 2 + 1] - az);
    const tx = (r[j * 2] - ax) / (len || 1), tz = (r[j * 2 + 1] - az) / (len || 1), [nx, nz] = nrm[i];
    // bays that lie on this wall with their whole pane
    for (let bay = Math.ceil(along / S.bay - PANE.u0); (bay + PANE.u1) * S.bay <= along + len; bay++) {
      const s0 = (bay + PANE.u0) * S.bay - along, s1 = (bay + PANE.u1) * S.bay - along;
      if (s0 < 0) continue;
      for (let floor = Math.ceil((ySkin - yBase) / FLOOR_H - PANE.v0); yBase + (floor + PANE.v1) * FLOOR_H <= yEdge; floor++) {
        const y0 = yBase + (floor + PANE.v0) * FLOOR_H, y1 = yBase + (floor + PANE.v1) * FLOOR_H;
        if (y0 < ySkin) continue;
        windows++;
        if (litRoll(b.id, bay, floor) >= LIT_SHARE) continue;
        lit++;
        const base = L.pos.length / 3;
        const x0 = ax + tx * s0 + nx * d, z0 = az + tz * s0 + nz * d, x1 = ax + tx * s1 + nx * d, z1 = az + tz * s1 + nz * d;
        L.pos.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0);
        // front towards the wall's normal: (p1 - p0) x (p3 - p0) = (t) x (up) = (-tz, 0, tx) . (nx, 0, nz)
        if (-tz * nx + tx * nz >= 0) L.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else L.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
      }
    }
    along += len;
  }
  return { windows, lit };
}

/** Gable roofs (P13-F4-T2, card S5 = A): only on footprints with 4 corners (convex) and at most this high (m). */
export const GABLE_MAX_H = 12;
/** Without a `roofShape` tag a gable also needs a narrow footprint (P14-F5-T5): its shorter pair of walls is at most this long (m). */
export const GABLE_MAX_WIDTH = 12;
/** In a fine zone (`town`) a building from this height (3 storeys; also the 9 m of an untagged one) stays flat without a `roofShape` tag (P14-F5-T7). */
export const TOWN_FLAT_FROM_H = 9;
/** Roof pitch of a gable (rise over half the width) and its highest rise (m). */
const GABLE_PITCH = Math.tan((30 * Math.PI) / 180);
const GABLE_MAX_RISE = 4;
const ROOF_TINT = [0.42, 0.3, 0.26];

/** `roof:shape` values drawn as a gable (P14-F4-T1): every pitched roof with a ridge; any other value stays flat. */
const PITCHED = new Set(['gabled', 'hipped', 'half-hipped', 'side_hipped', 'gambrel', 'mansard', 'saltbox']);

/**
 * The cleaned outer ring when the building gets a gable roof (4 corners, convex), else null. Without `roofShape` only
 * up to 12 m high and 12 m wide (a wide low block is a flat shop or hall); with it only a pitched shape, at any size.
 * In a fine zone (`town`) without the tag: also under 3 storeys and no commercial kind.
 */
export function gableRing(b: BuildingInput): number[] | null {
  if (b.ring.length < 8) return null;
  if (b.roofShape !== undefined ? !PITCHED.has(b.roofShape) : resolveBuildingHeight(b) > GABLE_MAX_H) return null;
  if (b.town && b.roofShape === undefined && (resolveBuildingHeight(b) >= TOWN_FLAT_FROM_H || COMMERCIAL.has(b.kind ?? 'yes'))) return null;
  if ((b.holes ?? []).some((h) => h.length >= 6)) return null;
  const r = cleanRing(orientRing(b.ring, true));
  if (r.length !== 8) return null;
  for (let i = 0; i < 4; i++) {
    const a = i * 2, p = ((i + 1) % 4) * 2, c = ((i + 2) % 4) * 2;
    const turn = (r[p] - r[a]) * (r[c + 1] - r[p + 1]) - (r[p + 1] - r[a + 1]) * (r[c] - r[p]);
    // With the ring oriented as `buildings.ts` extrudes it, every corner of a convex footprint turns this way.
    if (turn <= 0) return null;
  }
  if (b.roofShape === undefined) {
    const len = (i: number): number => Math.hypot(r[((i + 1) % 4) * 2] - r[i * 2], r[((i + 1) % 4) * 2 + 1] - r[i * 2 + 1]);
    if (Math.min(len(0) + len(2), len(1) + len(3)) / 2 > GABLE_MAX_WIDTH) return null;
  }
  return r;
}

/**
 * A gable on top of the flat roof at yTop: the ridge joins the middles of the two shorter opposite walls, two slopes
 * fall to the longer walls and two upright gable ends stand on the shorter ones. Together they cover the footprint.
 */
function appendGable(B: Buffers, r: number[], yTop: number): void {
  const P = (i: number): number[] => [r[(i % 4) * 2], r[(i % 4) * 2 + 1]];
  const len = (i: number): number => Math.hypot(P(i + 1)[0] - P(i)[0], P(i + 1)[1] - P(i)[1]);
  // Ends on edges s and s + 2 (the shorter pair), slopes on s + 1 and s + 3.
  const s = len(0) + len(2) <= len(1) + len(3) ? 0 : 1;
  const mid = (i: number): number[] => [(P(i)[0] + P(i + 1)[0]) / 2, (P(i)[1] + P(i + 1)[1]) / 2];
  const m0 = mid(s), m1 = mid(s + 2);
  // Half the width: distance from the ridge line to the farthest corner.
  const rx = m1[0] - m0[0], rz = m1[1] - m0[1], rl = Math.hypot(rx, rz) || 1;
  let half = 0;
  for (let i = 0; i < 4; i++) half = Math.max(half, Math.abs(((P(i)[0] - m0[0]) * rz - (P(i)[1] - m0[1]) * rx) / rl));
  const rise = Math.min(GABLE_MAX_RISE, half * GABLE_PITCH);
  if (rise < 0.2) return;
  const yR = yTop + rise;
  const at = (p: number[], y: number): number[] => [p[0], y, p[1]];
  const ra = at(m0, yR), rb = at(m1, yR);
  const tri = (a: number[], b: number[], c: number[], up: boolean): void => {
    // Normal of the plane through a, b, c, turned to face outwards (up for slopes).
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-9) return;
    n = n.map((v) => v / l);
    if (up ? n[1] < 0 : false) n = n.map((v) => -v);
    quad(B, [a, b, c, c], n, ROOF_TINT);
  };
  // Gable ends: upright triangles over the end walls, facing out like the wall.
  const nrm = edgeNormals(r);
  for (const e of [s, s + 2]) {
    const a = at(P(e), yTop), b = at(P(e + 1), yTop), top = e === s ? ra : rb;
    const n = [nrm[e % 4][0], 0, nrm[e % 4][1]];
    quad(B, [a, b, top, top], n, ROOF_TINT);
  }
  // Slopes: the side wall's corners at the eaves up to the ridge.
  for (const e of [s + 1, s + 3]) {
    const a = at(P(e), yTop), b = at(P(e + 1), yTop);
    // Edge e runs from the end wall s (or s + 2) to the other one.
    const [first, second] = e === s + 1 ? [ra, rb] : [rb, ra];
    tri(a, b, second, true);
    tri(a, second, first, true);
  }
}

function emptyBuffers(): Buffers { return { pos: [], nor: [], uvs: [], col: [], idx: [] }; }
function toData(B: Buffers): ExtrudedGeometryData {
  return {
    positions: new Float32Array(B.pos),
    normals: new Float32Array(B.nor),
    uvs: new Float32Array(B.uvs),
    colors: new Float32Array(B.col),
    indices: new Uint32Array(B.idx),
  };
}

/** Facade parts of a list of buildings in one payload (pure, testable in Node). */
export function buildFacadeData(list: BuildingInput[], baseYOf: (b: BuildingInput) => number): ExtrudedGeometryData {
  const B = emptyBuffers();
  for (const b of list) appendFacade(b, baseYOf(b), B);
  return toData(B);
}

export interface FacadeBuilder {
  /** Builds on for at most `budgetMs`; true once every building is done. */
  step(budgetMs: number, now?: () => number): boolean;
  done(): boolean;
  /** The finished payload (call after `done()`). */
  data(): ExtrudedGeometryData;
  /** The lit panes of the same buildings (P14-F5-T4; call after `done()`). */
  lit(): { positions: Float32Array; indices: Uint32Array };
}

/** Builds the facades of `list` in slices, so that no frame waits long for a crowded tile. */
export function createFacadeBuilder(list: BuildingInput[], baseYOf: (b: BuildingInput) => number): FacadeBuilder {
  const B = emptyBuffers();
  const L: LitBuffers = { pos: [], idx: [] };
  let next = 0;
  let result: ExtrudedGeometryData | null = null;
  const clock = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  return {
    step(budgetMs, now = clock) {
      if (result) return true;
      const t0 = now();
      while (next < list.length) {
        const b = list[next++];
        appendFacade(b, baseYOf(b), B);
        appendLitWindows(b, baseYOf(b), L);
        if (now() - t0 >= budgetMs) break;
      }
      if (next >= list.length) result = toData(B);
      return result !== null;
    },
    done: () => result !== null,
    data() {
      if (!result) throw new Error('facade builder not done');
      return result;
    },
    lit() {
      if (!result) throw new Error('facade builder not done');
      return { positions: new Float32Array(L.pos), indices: new Uint32Array(L.idx) };
    },
  };
}

let cachedTex: CanvasTexture | null = null;
/** One window bay per texture repeat: white wall round a dark pane with a sill; a floor line at the bottom. */
function facadeTexture(): CanvasTexture {
  if (cachedTex) return cachedTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#d4d4d4';
  g.fillRect(0, 60, 64, 4); // floor line (canvas y down = v up: the bottom of each floor)
  g.fillStyle = '#3a4756';
  g.fillRect(12, 12, 40, 38);
  g.fillStyle = '#5d7085';
  g.fillRect(14, 14, 17, 16);
  g.fillRect(33, 14, 17, 16);
  g.fillStyle = '#e8e8e8';
  g.fillRect(10, 50, 44, 3); // sill
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.needsUpdate = true;
  cachedTex = tex;
  return tex;
}

/** The one material of every facade mesh (vertex colours times the window texture). */
export function createFacadeMaterial(): MeshLambertMaterial {
  return new MeshLambertMaterial({ vertexColors: true, map: facadeTexture() });
}

/** Side of the squares the facades are built and dropped in (m). */
export const FACADE_TILE_M = 200;
/** Time a frame spends on facades at most (ms). */
export const FACADE_BUDGET_MS = 4;

export interface FacadeTile {
  key: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  items: { b: BuildingInput; baseYOf: (b: BuildingInput) => number }[];
  /** Grows when another building cell adds buildings to this square. */
  version: number;
}

/** Sorts a cell's buildings into facade squares by their first corner (cheap: no heights are looked up here). */
export function indexFacadeTiles(
  list: BuildingInput[], baseYOf: (b: BuildingInput) => number, into: Map<string, FacadeTile>, tileM = FACADE_TILE_M,
): void {
  for (const b of list) {
    if (b.ring.length < 6) continue;
    const tx = Math.floor(b.ring[0] / tileM), tz = Math.floor(b.ring[1] / tileM);
    const key = `${tx},${tz}`;
    let t = into.get(key);
    if (!t) {
      t = { key, bounds: { minX: tx * tileM, maxX: (tx + 1) * tileM, minZ: tz * tileM, maxZ: (tz + 1) * tileM }, items: [], version: 0 };
      into.set(key, t);
    }
    t.items.push({ b, baseYOf });
    t.version++;
  }
}

function boxDist(x: number, z: number, b: FacadeTile['bounds']): number {
  const dx = Math.max(b.minX - x, 0, x - b.maxX), dz = Math.max(b.minZ - z, 0, z - b.maxZ);
  return Math.hypot(dx, dz);
}

export interface FacadeLayer {
  /** A building cell has loaded: its buildings may get facades. */
  add(list: BuildingInput[], baseYOf: (b: BuildingInput) => number): void;
  /** Builds (within FACADE_BUDGET_MS) the squares within `radius` of (x, z), drops those beyond `radius` + one square. */
  update(x: number, z: number, radius?: number): void;
  stats(): { tiles: number; building: string | null };
  dispose(): void;
}

/** The colour of a lit window: warm, drawn as it is (no light falls on it). */
export const LIT_WINDOW_COLOR = 0xffd28a;

/**
 * Facade meshes, one per built square, added to `parent`. With `lights` (P14-F5-T4): the lit panes of each square go
 * there as one mesh; the caller shows that group only at night.
 */
export function createFacadeLayer(
  parent: Group, tileM = FACADE_TILE_M, makeMaterial: () => MeshLambertMaterial = createFacadeMaterial, lights?: Group,
): FacadeLayer {
  const tiles = new Map<string, FacadeTile>();
  const built = new Map<string, { mesh: Mesh | null; version: number; lit?: Mesh }>();
  let material: MeshLambertMaterial | null = null;
  let litMaterial: Material | null = null;
  let job: { key: string; version: number; builder: FacadeBuilder } | null = null;

  const drop = (key: string): void => {
    const m = built.get(key);
    if (!m) return;
    if (m.mesh) {
      parent.remove(m.mesh);
      m.mesh.geometry.dispose();
    }
    if (m.lit) {
      lights?.remove(m.lit);
      m.lit.geometry.dispose();
    }
    built.delete(key);
  };

  return {
    add(list, baseYOf) { indexFacadeTiles(list, baseYOf, tiles, tileM); },
    update(x, z, radius = FACADE_RADIUS_M) {
      for (const [key, m] of built) {
        const t = tiles.get(key);
        if (!t || boxDist(x, z, t.bounds) > radius + tileM) drop(key);
        else if (m.version !== t.version && !job) drop(key);
      }
      if (job) {
        const t = tiles.get(job.key);
        if (!t || t.version !== job.version || boxDist(x, z, t.bounds) > radius + tileM) job = null;
      }
      if (!job) {
        // Nearest square within reach that is not built yet: only the squares round (x, z) are looked at.
        const reach = Math.ceil(radius / tileM);
        const cx = Math.floor(x / tileM), cz = Math.floor(z / tileM);
        let best: FacadeTile | null = null, bestD = Infinity;
        for (let dx = -reach; dx <= reach; dx++) {
          for (let dz = -reach; dz <= reach; dz++) {
            const t = tiles.get(`${cx + dx},${cz + dz}`);
            if (!t || built.has(t.key)) continue;
            const d = boxDist(x, z, t.bounds);
            if (d <= radius && d < bestD) { best = t; bestD = d; }
          }
        }
        if (!best) return;
        const items = best.items.slice();
        const yOf = new Map<BuildingInput, (b: BuildingInput) => number>();
        for (const it of items) yOf.set(it.b, it.baseYOf);
        job = { key: best.key, version: best.version, builder: createFacadeBuilder(items.map((it) => it.b), (b) => yOf.get(b)!(b)) };
      }
      if (!job.builder.step(FACADE_BUDGET_MS)) return;
      const data = job.builder.data();
      const panes = lights ? job.builder.lit() : null;
      const key = job.key, version = job.version;
      job = null;
      if (data.indices.length === 0) { built.set(key, { mesh: null, version }); return; }
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(data.positions, 3));
      geo.setAttribute('normal', new BufferAttribute(data.normals, 3));
      geo.setAttribute('uv', new BufferAttribute(data.uvs, 2));
      geo.setAttribute('color', new BufferAttribute(data.colors, 3));
      geo.setIndex(new BufferAttribute(data.indices, 1));
      material ??= makeMaterial();
      const mesh = new Mesh(geo, material);
      mesh.name = `facades ${key}`;
      // shadows (P10-F12, merged with `main`): a facade takes the shadow its wall takes; the wall behind it casts it
      mesh.userData.__noCastShadow = true;
      tagShadows(mesh);
      parent.add(mesh);
      let lit: Mesh | undefined;
      if (lights && panes && panes.indices.length > 0) {
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(panes.positions, 3));
        g.setIndex(new BufferAttribute(panes.indices, 1));
        lit = new Mesh(g, (litMaterial ??= new MeshBasicMaterial({ color: LIT_WINDOW_COLOR })));
        lit.name = `lit windows ${key}`;
        lights.add(lit);
      }
      built.set(key, { mesh, version, lit });
    },
    stats: () => ({ tiles: built.size, building: job?.key ?? null }),
    dispose() {
      for (const key of [...built.keys()]) drop(key);
      material?.dispose();
      litMaterial?.dispose();
      job = null;
    },
  };
}
