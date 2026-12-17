// Pure Web Mercator tile maths, terrarium elevation decoding, and quadtree tile selection (Tasks P2-8).
// No three.js or DOM imports so unit tests run directly in Node.
import type { LatLon } from '../geo';
import type { Vec3 } from '../sim';

export interface TileId {
  z: number;
  x: number;
  y: number;
}

/** [south, west, north, east] in WGS84 degrees. */
export type GeoBbox = [number, number, number, number];
export type DetailZone = 'fine' | 'medium' | 'coarse';

export interface TileBoundsLocal {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TileProjector {
  toLocal(p: LatLon): Vec3;
}

/** Decodes Mapzen/AWS Terrarium RGB bytes to elevation in metres. */
export function terrariumHeight(r: number, g: number, b: number): number {
  return r * 256 + g + b / 256 - 32768;
}

/** Fractional Web Mercator tile coordinates at zoom `z`. */
export function latLonToTile(lat: number, lon: number, z: number): { x: number; y: number } {
  const n = 2 ** z;
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lon + 180) / 360) * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n };
}

/** WGS84 lat/lon of fractional Web Mercator tile coordinates (x, y) at zoom `z`. */
export function tileToLatLon(x: number, y: number, z: number): LatLon {
  const n = 2 ** z;
  return {
    lon: (x / n) * 360 - 180,
    lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI,
  };
}

/** Geo bbox [south, west, north, east] of tile (z, x, y). */
export function tileGeoBbox(t: TileId): GeoBbox {
  const nw = tileToLatLon(t.x, t.y, t.z);
  const se = tileToLatLon(t.x + 1, t.y + 1, t.z);
  return [se.lat, nw.lon, nw.lat, se.lon];
}

/** Local metre bounding box of tile (z, x, y). */
export function tileLocalBounds(t: TileId, enu: TileProjector): TileBoundsLocal {
  const nw = enu.toLocal(tileToLatLon(t.x, t.y, t.z));
  const se = enu.toLocal(tileToLatLon(t.x + 1, t.y + 1, t.z));
  return {
    minX: Math.min(nw.x, se.x),
    maxX: Math.max(nw.x, se.x),
    minZ: Math.min(nw.z, se.z),
    maxZ: Math.max(nw.z, se.z),
  };
}

/** Shortest horizontal distance from point (x, z) to axis-aligned box `b` (0 when inside). */
export function distToBox(x: number, z: number, b: TileBoundsLocal): number {
  const dx = x < b.minX ? b.minX - x : x > b.maxX ? x - b.maxX : 0;
  const dz = z < b.minZ ? b.minZ - z : z > b.maxZ ? z - b.maxZ : 0;
  return Math.hypot(dx, dz);
}

export function bboxesOverlap(a: GeoBbox, b: GeoBbox): boolean {
  return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
}

/** Split distance thresholds (m) by child zoom level (Tasks P2-8: 500 m z16, 1.5 km z15, 4 km z14, 10 km z13, else z11). */
const SPLIT_DIST: Record<number, number> = {
  12: 14_000,
  13: 10_000,
  14: 4_000,
  15: 1_500,
  16: 500,
  17: 250,
};

/** A place away from the main near area that has its own near terrain, down to these zooms (P10-F10-T4). */
export interface TerrainSite {
  box: GeoBbox;
  terrainZoom: number;
  imageryZoom: number;
  /** Drawn while the camera is this near to the box (m); absent = SITE_REACH_M. */
  reachM?: number;
}

/** A site's terrain is drawn while the camera is within this many metres of its box; beyond, the far terrain shows. */
export const SITE_REACH_M = 32_000;

/**
 * A site's terrain covers whole tiles of this zoom (its finest heights): those that touch the box, and what else lies in a
 * coarser tile while that one is drawn. `buildFarMountains` splits the coarse terrain along the same lines.
 */
export const SITE_WHOLE_ZOOM = 12;

/**
 * Which part of the coarse terrain a place belongs to; `at(zoom)` = the tile it lies in. null = the part that is always drawn;
 * `site` = the one that goes while that site's own tiles are drawn; with `tile`, beside the site's box, while that tile is.
 */
export function coarsePart(at: (zoom: number) => TileId, sites: readonly GeoBbox[]): { site: number; tile?: string } | null {
  if (!sites.length) return null;
  const t = at(11), box = tileGeoBbox(t), site = sites.findIndex((s) => bboxesOverlap(box, s));
  if (site < 0) return null;
  return bboxesOverlap(tileGeoBbox(at(SITE_WHOLE_ZOOM)), sites[site]) ? { site } : { site, tile: `11/${t.x}/${t.y}` };
}

export interface QuadtreeOptions {
  nearBbox: GeoBbox;
  fineBboxes?: GeoBbox[];
  detail?: DetailZone;
  minZoom?: number;
  maxZoom?: number;
  /** Tiles up to this zoom that touch `nearBbox` are covered wholly, not only their children that touch it. */
  wholeZoom?: number;
}

/**
 * Selects a non-overlapping set of quadtree leaf tiles covering `nearBbox` around `cameraPos` (Tasks P2-8).
 * Nearer tiles subdivide to higher zoom levels; `coarse` halves split distances; `fine` allows z17 in `fineBboxes`.
 */
export function selectQuadtreeTiles(
  cameraPos: { x: number; z: number },
  enu: TileProjector,
  opts: QuadtreeOptions,
): (TileId & { bounds: TileBoundsLocal; dist: number })[] {
  const minZ = opts.minZoom ?? 11;
  const detail = opts.detail ?? 'medium';
  const scale = detail === 'coarse' ? 0.5 : 1;
  const maxZBase = opts.maxZoom ?? 16;
  const fineBoxes = opts.fineBboxes ?? [];

  const [south, west, north, east] = opts.nearBbox;
  const nw = latLonToTile(north, west, minZ);
  const se = latLonToTile(south, east, minZ);
  const n = 2 ** minZ;
  const x0 = Math.max(0, Math.floor(nw.x));
  const x1 = Math.min(n - 1, Math.floor(se.x));
  const y0 = Math.max(0, Math.floor(nw.y));
  const y1 = Math.min(n - 1, Math.floor(se.y));

  const leaves: (TileId & { bounds: TileBoundsLocal; dist: number })[] = [];

  const visit = (t: TileId): void => {
    const gbox = tileGeoBbox(t);
    if (t.z <= (opts.wholeZoom ?? Infinity) && !bboxesOverlap(gbox, opts.nearBbox)) return;
    const bounds = tileLocalBounds(t, enu);
    const dist = distToBox(cameraPos.x, cameraPos.z, bounds);
    const nextZ = t.z + 1;
    const allowFine = detail === 'fine' && nextZ === 17 && fineBoxes.some((fb) => bboxesOverlap(gbox, fb));
    const canSplit = nextZ <= maxZBase || allowFine;
    const thresh = (SPLIT_DIST[nextZ] ?? 0) * scale;
    if (canSplit && dist < thresh) {
      visit({ z: nextZ, x: t.x * 2, y: t.y * 2 });
      visit({ z: nextZ, x: t.x * 2 + 1, y: t.y * 2 });
      visit({ z: nextZ, x: t.x * 2, y: t.y * 2 + 1 });
      visit({ z: nextZ, x: t.x * 2 + 1, y: t.y * 2 + 1 });
      return;
    }
    leaves.push({ ...t, bounds, dist });
  };

  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) visit({ z: minZ, x, y });
  }
  leaves.sort((a, b) => a.dist - b.dist || a.z - b.z || a.x - b.x || a.y - b.y);
  return leaves;
}

/**
 * Height at (u, v) in 0..1 (east, south) of a tile drawn as `seg` x `seg` cells of two triangles each, cut from the
 * north-east to the south-west corner; `at(i)` = height of point i, row by row.
 */
export function gridHeight(at: (i: number) => number, seg: number, u: number, v: number): number {
  const gx = Math.max(0, Math.min(1, u)) * seg, gz = Math.max(0, Math.min(1, v)) * seg;
  const c = Math.min(seg - 1, Math.floor(gx)), r = Math.min(seg - 1, Math.floor(gz)), fx = gx - c, fz = gz - r;
  const i = r * (seg + 1) + c, ne = at(i + 1), sw = at(i + seg + 1);
  if (fx + fz <= 1) { const nw = at(i); return nw + (ne - nw) * fx + (sw - nw) * fz; }
  const se = at(i + seg + 2);
  return se + (sw - se) * (1 - fx) + (ne - se) * (1 - fz);
}

/** True when a tile's zoom is <= 16 or (for z17) the tile itself overlaps one of `fineBoxes` (FB1 regression fix). */
export function hasFineImagery(id: TileId, fineBoxes: GeoBbox[]): boolean {
  if (id.z < 17) return true;
  const gbox = tileGeoBbox(id);
  return fineBoxes.some((fb) => bboxesOverlap(gbox, fb));
}

/** Look-ahead horizon (s) used to shift scenery tile/building loading ahead of travel (Tasks P2-13). */
export const PRELOAD_LOOKAHEAD_S = 4;

/** Shifts `cameraPos` horizontally along `heading` (0 = north = -z, clockwise positive) by `speed * lookAheadSec` metres. */
export function preloadFocus(
  cameraPos: Vec3,
  heading: number,
  speed: number,
  lookAheadSec = PRELOAD_LOOKAHEAD_S,
): Vec3 {
  const shift = speed * lookAheadSec;
  return {
    x: cameraPos.x + Math.sin(heading) * shift,
    y: cameraPos.y,
    z: cameraPos.z - Math.cos(heading) * shift,
  };
}
