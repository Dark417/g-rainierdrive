// Open-data 3D terrain quadtree scenery (Tasks P2-8). Reads cached tiles from /scenery/* (data/cache/).
import {
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  Group,
  LinearFilter,
  Mesh,
  MeshLambertMaterial,
  SRGBColorSpace,
  Texture,
} from 'three';
import { tagShadows } from '../render';
import type { Vec3 } from '../sim';
import { createBuildingCellChunk, lowestGround, resolveBuildingHeight, type BuildingCellChunk, type BuildingInput } from './buildings';
import { FACADE_RADIUS_M, createFacadeLayer } from './facades';
import type { BackdropJson } from './backdrop';
import type { HighHorizonJson } from './high-horizon';
import { createBackdropLayer } from './backdrop-layer';
import { buildFarMountains, createCuts, createSkyDome, createWaterPlane } from './far';
import type { Scenery, SceneryStats } from './index';
import {
  SITE_REACH_M,
  SITE_WHOLE_ZOOM,
  bboxesOverlap,
  coarsePart,
  distToBox,
  gridHeight,
  hasFineImagery,
  latLonToTile,
  selectQuadtreeTiles,
  terrariumHeight,
  tileGeoBbox,
  tileToLatLon,
  type DetailZone,
  type GeoBbox,
  type TerrainSite,
  type TileBoundsLocal,
  type TileId,
  type TileProjector,
} from './tiles';

export interface RoadHeightSample {
  /** Road surface elevation (m). */
  h: number;
  /** Horizontal distance from the road centreline (m). */
  dist: number;
  /** Road half-width (m). */
  halfWidth: number;
}

export interface OpenDataSceneryOptions {
  /** Base URL for cached tiles; default '/scenery'. */
  baseUrl?: string;
  /** Optional road-flattening query supplied by the game layer (scenery never imports world). */
  roadHeight?: (x: number, z: number) => RoadHeightSample | null;
  /** Returns true when a building footprint centre should be skipped (e.g. inside the road corridor or a landmark). */
  excludeBuilding?: (x: number, z: number) => boolean;
  /** P10-F2-T1: the footprints of each building cell as it loads (the drawn ones, standing on the ground), for collision. */
  onBuildings?: (footprints: { ring: number[]; baseY: number; height: number }[]) => void;
  /** Ridges on the horizon (data/backdrop.json), drawn from 30 km on; absent = far terrain at every distance, as before P10-F7. */
  backdrop?: BackdropJson;
  /** The land round the launch places (data/high-horizon.json), drawn instead of those ridges after `fromAbove(true)`. */
  highHorizon?: HighHorizonJson;
  /** Converts local metres to WGS84 lat/lon (used to sample DEM elevation for buildings and far terrain). */
  toLatLon?: (p: Vec3) => { lat: number; lon: number };
  /** Approximate distance (m) from a local point to the nearest road; far terrain drops no earth curvature near roads. */
  roadDistance?: (x: number, z: number) => number;
  /** Initial detail level; default 'medium'. */
  detail?: DetailZone;
  /** Game-layer fine-detail rectangles (z17 allowed when detail is 'fine'); falls back to manifest.areas.fine. */
  fineZones?: GeoBbox[];
  /** Radius (m) around focus point that must be loaded for `ready()` to return true; default 1500. */
  readyRadiusM?: number;
  /** Near terrain came or went and nothing more is on its way: what stands on it is placed again, also while the game is paused. */
  onLandChanged?: () => void;
}

interface Manifest {
  available?: boolean;
  areas?: { near: GeoBbox; far: GeoBbox; fine?: Record<string, GeoBbox>; sites?: TerrainSite[] };
  terrain?: { zooms: number[] };
  imagery?: { zooms: number[] };
  buildings?: { files: { file: string; count: number; bounds: [number, number, number, number] }[] };
  missing?: string[];
  attribution?: string[];
}

interface DecodedDem {
  w: number;
  h: number;
  heights: Float32Array;
}

interface TerrainTileMesh {
  key: string;
  id: TileId;
  bounds: TileBoundsLocal;
  grid: Float32Array; // (SEG+1)^2 heights, as drawn, for heightAt()
  mesh: Mesh;
  geo: BufferGeometry;
  mat: MeshLambertMaterial;
  tex: Texture | null;
  /** Imagery cache key this tile holds a reference on, and whether `tex` is a private crop clone. */
  texKey: string | null;
  cropped: boolean;
}

const SEG = 32; // 33x33 vertices per tile
const VERTS = SEG + 1;
const SKIRT_DROP = 25; // m downward skirt along all 4 edges to hide LOD seams
const ROAD_SINK = 0.3; // m terrain pushed below road surface
const ROAD_BLEND = 40; // m linear embankment outside flat corridor
const MAX_BUILD_PER_FRAME = 2;
const MAX_TERRAIN_ZOOM = 14;
const TOP_ZOOM = 17; // the finest tiles that are drawn
const MAX_DEM_CACHE = 192; // decoded DEM tiles kept (512 KB-1 MB each)
const MAX_TEX_CACHE = 96; // imagery textures kept (decoded ImageBitmap + GPU copy)
const WATER_LEVEL = 0.2;

export interface RefCache<V> {
  /** Cached promise for `key`, loading it once; marks it most recently used. `pin` = never evict. */
  get(key: string, load: () => Promise<V | null>, pin?: boolean): Promise<V | null>;
  acquire(key: string): void;
  release(key: string): void;
  /** Evicts everything, including referenced and pinned entries. */
  clear(): void;
  readonly size: number;
}

/**
 * LRU cache bounded to `max` entries; only entries that have finished loading, have no references and are not pinned
 * are evicted (oldest first). An entry still loading is never evicted: its waiting consumer acquires it after the await,
 * so the size may stay over `max` until loads finish and a later `get` or `release` trims it.
 */
export function createRefCache<V>(max: number, onEvict: (value: V, key: string) => void): RefCache<V> {
  const entries = new Map<string, { p: Promise<V | null>; refs: number; pinned: boolean; settled: boolean }>();
  const evict = (key: string, p: Promise<V | null>): void => {
    entries.delete(key);
    void p.then((v) => { if (v) onEvict(v, key); });
  };
  const trim = (keep: string): void => {
    for (const [k, e] of entries) {
      if (entries.size <= max) break;
      if (k !== keep && e.settled && e.refs === 0 && !e.pinned) evict(k, e.p);
    }
  };
  return {
    get(key, load, pin = false) {
      let e = entries.get(key);
      if (e) entries.delete(key);
      else {
        const created = { p: load(), refs: 0, pinned: false, settled: false };
        // Registered before any consumer awaits p, so it runs just before them, and they acquire before any other get.
        const done = (): void => { created.settled = true; };
        created.p.then(done, done);
        e = created;
      }
      entries.set(key, e);
      if (pin) e.pinned = true;
      trim(key);
      return e.p;
    },
    acquire(key) {
      const e = entries.get(key);
      if (e) e.refs++;
    },
    release(key) {
      const e = entries.get(key);
      if (!e) return;
      e.refs = Math.max(0, e.refs - 1);
      trim('');
    },
    clear() {
      for (const [k, e] of [...entries]) evict(k, e.p);
    },
    get size() { return entries.size; },
  };
}

const parseKey = (k: string): TileId => {
  const [z, x, y] = k.split('/').map(Number);
  return { z, x, y };
};

/**
 * Which active tiles may be removed now. A tile that is no longer desired stays while a desired tile overlaps its
 * area (an ancestor or descendant in the quadtree) that is not yet built, so a LOD change never opens a terrain gap.
 * Tiles with no desired tile over their area (left the view) are removed at once.
 */
export function selectRemovableTiles(activeKeys: Iterable<string>, desiredKeys: ReadonlySet<string>): string[] {
  const active = new Set(activeKeys);
  const built = new Set<string>();
  const wanted = new Set<string>(); // desired tiles and all their ancestors
  for (const k of desiredKeys) {
    if (active.has(k)) built.add(k);
    let t = parseKey(k);
    while (t.z > 0) { wanted.add(`${t.z}/${t.x}/${t.y}`); t = { z: t.z - 1, x: t.x >> 1, y: t.y >> 1 }; }
  }
  const MAX_Z = 20;
  const coveredBelow = (t: TileId): boolean => {
    const k = `${t.z}/${t.x}/${t.y}`;
    if (built.has(k)) return true;
    if (!wanted.has(k)) return true; // nothing finer comes here (beside a site's box): what lies below shows again
    if (desiredKeys.has(k) || t.z >= MAX_Z) return false;
    for (let i = 0; i < 4; i++) {
      if (!coveredBelow({ z: t.z + 1, x: t.x * 2 + (i & 1), y: t.y * 2 + (i >> 1) })) return false;
    }
    return true;
  };
  const coveredAbove = (t: TileId): boolean => {
    for (let z = t.z - 1; z >= 0; z--) {
      const s = t.z - z;
      if (built.has(`${z}/${t.x >> s}/${t.y >> s}`)) return true;
    }
    return false;
  };
  const out: string[] = [];
  for (const k of active) {
    if (desiredKeys.has(k)) continue;
    const t = parseKey(k);
    let hasDesiredAbove = false;
    for (let z = t.z - 1; z >= 0 && !hasDesiredAbove; z--) hasDesiredAbove = desiredKeys.has(`${z}/${t.x >> (t.z - z)}/${t.y >> (t.z - z)}`);
    const replaced = wanted.has(k) || hasDesiredAbove; // a desired tile overlaps this area
    if (!replaced || coveredAbove(t) || (wanted.has(k) && coveredBelow(t))) out.push(k);
  }
  return out;
}

/**
 * Whether a site's own terrain covers its box, so that the coarse terrain there stays hidden. It does from the moment
 * every tile it wants is built (or known to have no land), and keeps doing so through later LOD changes: the old tiles stay until their
 * replacements are built (`selectRemovableTiles`). It starts again when the camera has left the site (no tiles wanted).
 */
export function siteCovered(before: boolean, wanted: readonly string[], active: { has(key: string): boolean }): boolean {
  return wanted.length > 0 && (before || wanted.every((t) => active.has(t)));
}

/**
 * P14-F5-T6: the lowest the ground can be drawn at a place, for the foot of a building's walls. Within reach of a road
 * `buildTileGeometry` bends the terrain towards the road (flat beside it, then ROAD_BLEND m of bank), by an amount
 * that depends on the tile's zoom; where the road lies lower than the DEM (a cut in a slope) the drawn ground is
 * lower than the DEM, at most down to the road less ROAD_SINK.
 */
export function lowGroundNearRoads(demAt: (x: number, z: number) => number, roadHeight?: (x: number, z: number) => RoadHeightSample | null): (x: number, z: number) => number {
  return (x, z) => {
    const y = demAt(x, z), rh = roadHeight?.(x, z);
    return rh ? Math.min(y, rh.h - ROAD_SINK) : y;
  };
}

/** Builds the 33x33 grid + 4 downward edge skirts geometry for a terrain tile. */
export function buildTileGeometry(
  id: TileId,
  bounds: TileBoundsLocal,
  enu: TileProjector,
  sampleDem: (fx: number, fy: number) => number,
  roadHeight?: (x: number, z: number) => RoadHeightSample | null,
): { geo: BufferGeometry; grid: Float32Array } {
  const step = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) / SEG;
  const grid = new Float32Array(VERTS * VERTS);
  const gridPos = new Float32Array(VERTS * VERTS * 3);
  const gridUv = new Float32Array(VERTS * VERTS * 2);

  for (let row = 0; row < VERTS; row++) {
    const v = row / SEG;
    for (let col = 0; col < VERTS; col++) {
      const u = col / SEG;
      const ll = tileToLatLon(id.x + u, id.y + v, id.z);
      const p = enu.toLocal(ll);
      let y = sampleDem(u, v);
      if (y < WATER_LEVEL) y = 0;
      if (roadHeight) {
        const rh = roadHeight(p.x, p.z);
        if (rh) {
          const flatR = rh.halfWidth + 1.5 * step;
          const target = rh.h - ROAD_SINK;
          if (rh.dist <= flatR) y = target;
          else if (rh.dist < flatR + ROAD_BLEND) {
            const t = (rh.dist - flatR) / ROAD_BLEND;
            y = target * (1 - t) + y * t;
          }
        }
      }
      const idx = row * VERTS + col;
      grid[idx] = y;
      gridPos[idx * 3] = p.x;
      gridPos[idx * 3 + 1] = y;
      gridPos[idx * 3 + 2] = p.z;
      gridUv[idx * 2] = u;
      gridUv[idx * 2 + 1] = 1 - v;
    }
  }

  // Main grid + 4 skirt strips (4 * VERTS extra vertices, 4 * SEG * 2 extra triangles)
  const skirtVerts = 4 * VERTS;
  const positions = new Float32Array((VERTS * VERTS + skirtVerts) * 3);
  const uvs = new Float32Array((VERTS * VERTS + skirtVerts) * 2);
  positions.set(gridPos);
  uvs.set(gridUv);

  const indices: number[] = [];
  for (let r = 0; r < SEG; r++) {
    for (let c = 0; c < SEG; c++) {
      const a = r * VERTS + c;
      const b = a + 1;
      const d = a + VERTS;
      const e = d + 1;
      // Front face up (+y): (x increases east, z increases south)
      indices.push(a, d, b, b, d, e);
    }
  }

  // Helper to append one skirt along a sequence of top-vertex indices
  let nextV = VERTS * VERTS;
  const addSkirt = (edge: number[], flip: boolean): void => {
    const base = nextV;
    for (let i = 0; i < edge.length; i++) {
      const top = edge[i];
      positions[nextV * 3] = positions[top * 3];
      positions[nextV * 3 + 1] = positions[top * 3 + 1] - SKIRT_DROP;
      positions[nextV * 3 + 2] = positions[top * 3 + 2];
      uvs[nextV * 2] = uvs[top * 2];
      uvs[nextV * 2 + 1] = uvs[top * 2 + 1];
      nextV++;
    }
    for (let i = 0; i < edge.length - 1; i++) {
      const t0 = edge[i], t1 = edge[i + 1], b0 = base + i, b1 = base + i + 1;
      if (flip) indices.push(t0, t1, b0, t1, b1, b0);
      else indices.push(t0, b0, t1, t1, b0, b1);
    }
  };
  // Skirt fronts face away from the tile: a seam is looked at from the neighbouring tile (back faces are culled).
  addSkirt(Array.from({ length: VERTS }, (_, c) => c), true); // north edge
  addSkirt(Array.from({ length: VERTS }, (_, c) => SEG * VERTS + c), false); // south edge
  addSkirt(Array.from({ length: VERTS }, (_, r) => r * VERTS), false); // west edge
  addSkirt(Array.from({ length: VERTS }, (_, r) => r * VERTS + SEG), true); // east edge

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(positions, 3));
  geo.setAttribute('uv', new BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, grid };
}

/** Browser-side Terrarium PNG decoding via createImageBitmap + 2D canvas (colorSpaceConversion: none). */
async function decodeTerrariumBlob(blob: Blob): Promise<DecodedDem> {
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const w = bmp.width, h = bmp.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  const data = ctx.getImageData(0, 0, w, h).data;
  const heights = new Float32Array(w * h);
  for (let i = 0, p = 0; i < heights.length; i++, p += 4) {
    heights[i] = terrariumHeight(data[p], data[p + 1], data[p + 2]);
  }
  return { w, h, heights };
}

function sampleBilinear(dem: DecodedDem, u: number, v: number): number {
  const gx = Math.max(0, Math.min(dem.w - 1, u * (dem.w - 1)));
  const gy = Math.max(0, Math.min(dem.h - 1, v * (dem.h - 1)));
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const x1 = Math.min(dem.w - 1, x0 + 1), y1 = Math.min(dem.h - 1, y0 + 1);
  const fx = gx - x0, fy = gy - y0;
  const h00 = dem.heights[y0 * dem.w + x0];
  const h10 = dem.heights[y0 * dem.w + x1];
  const h01 = dem.heights[y1 * dem.w + x0];
  const h11 = dem.heights[y1 * dem.w + x1];
  return h00 * (1 - fx) * (1 - fy) + h10 * fx * (1 - fy) + h01 * (1 - fx) * fy + h11 * fx * fy;
}

export interface OpenDataScenery extends Scenery {
  readonly manifestPromise: Promise<Manifest | null>;
  /** Adds a child Object3D layer (buildings, far mountains, landmarks) and updates reported counts. */
  addLayer(obj: unknown, counts?: { buildings?: number; landmarks?: number }): void;
  /** Sets the current building/landmark counts reported by `stats()`. */
  setCounts(counts: Partial<{ buildings: number; landmarks: number }>): void;
  /** Reads a cached terrarium DEM tile (used by far mountains / buildings). */
  loadDem(z: number, x: number, y: number): Promise<DecodedDem | null>;
  /** Loads an imagery Texture for (z, x, y), or null when unavailable. */
  loadImagery(z: number, x: number, y: number): Promise<Texture | null>;
  /** Squares where the game draws plain ground of its own: the coarse far terrain is pressed down there (P10-F10-T4). At most 49. */
  setPlainGround(boxes: readonly TileBoundsLocal[]): void;
  dispose(): void;
}

export function createOpenDataScenery(enu: TileProjector, opts: OpenDataSceneryOptions = {}): OpenDataScenery {
  const baseUrl = (opts.baseUrl ?? '/scenery').replace(/\/$/, '');
  const readyRadius = opts.readyRadiusM ?? 1500;
  const root = new Group();
  const skyDome = createSkyDome();
  const waterPlane = createWaterPlane();
  const farGroup = new Group();
  const overcast = { value: 0 }; // set by the view: 1 = rain or fog, and the mountains take the fog
  farGroup.userData = { overcast };
  const terrainGroup = new Group();
  const buildingsGroup = new Group();
  root.add(skyDome);
  root.add(waterPlane);
  root.add(farGroup);
  const backdrop = opts.backdrop ? createBackdropLayer(opts.backdrop, enu, opts.highHorizon) : null;
  if (backdrop) root.add(backdrop.group);
  root.add(terrainGroup);
  root.add(buildingsGroup);
  // P13-F4: facades of the buildings near the player, built in slices (one material, a mesh per 200 m square).
  // P14-F5-T4: the lit windows of the facades; the view shows the group with the street lights (at night)
  const windowLights = new Group();
  windowLights.name = 'lit-windows';
  windowLights.userData = { shownWith: 'streetLights' };
  buildingsGroup.add(windowLights);
  const facadeLayer = createFacadeLayer(buildingsGroup, undefined, undefined, windowLights);

  let farReady = false;
  const cuts = createCuts();
  let farDispose: (() => void) | null = null;
  let farHeight: ((lat: number, lon: number) => number | null) | null = null;
  /** Tiles of a site with no elevation at any zoom, so neither fine nor coarse terrain: not drawn. */
  const noLand = new Set<string>();

  let detail: DetailZone = opts.detail ?? 'medium';
  let manifest: Manifest | null = null;
  let manifestLoaded = false;
  let cacheAvailable = false;
  let missing = new Set<string>();
  let sites: (TerrainSite & { bounds: TileBoundsLocal })[] = [];
  const siteTiles: string[][] = []; // per site: the tiles it wants now; empty while the camera is far away
  const covered: boolean[] = []; // per site: its own tiles cover the box
  let fineBoxes: GeoBbox[] = opts.fineZones ? [...opts.fineZones] : [];
  let maxTerrainZoom = MAX_TERRAIN_ZOOM;
  let maxImageryZoom = 16;

  let buildingCount = 0;
  let landmarkCount = 0;

  interface BuildingCellState {
    file: string;
    bounds: TileBoundsLocal;
    chunk: BuildingCellChunk | null;
    loading: boolean;
    loaded: boolean;
  }
  let buildingCells: BuildingCellState[] = [];
  const demLoaded = new Map<string, DecodedDem>();

  const demCache = createRefCache<DecodedDem>(MAX_DEM_CACHE, (_dem, key) => { demLoaded.delete(key); });
  const texCache = createRefCache<Texture>(MAX_TEX_CACHE, (tex) => {
    tex.dispose();
    (tex.image as { close?: () => void } | null)?.close?.();
  });
  const activeTiles = new Map<string, TerrainTileMesh>();
  const pendingBuild = new Map<string, { id: TileId; bounds: TileBoundsLocal; dem: DecodedDem | null; demId: TileId; tex: Texture | null; texKey: string | null; cropped: boolean }>();
  const inFlight = new Set<string>();
  let desiredKeys = new Set<string>();
  let readyKeys = new Set<string>();
  let hasUpdated = false;
  let landChanged = false;
  let lastFocus: Vec3 = { x: 0, y: 0, z: 0 };
  let lastEye: Vec3 = lastFocus;
  let disposed = false;

  const manifestPromise: Promise<Manifest | null> = (async () => {
    try {
      const res = await fetch(`${baseUrl}/manifest.json`);
      if (!res.ok) return null;
      const m = (await res.json()) as Manifest;
      if (m.available === false || !m.areas?.near) return null;
      manifest = m;
      cacheAvailable = true;
      missing = new Set(m.missing ?? []);
      if (fineBoxes.length === 0) fineBoxes = Object.values(m.areas.fine ?? {});
      if (m.terrain?.zooms?.length) maxTerrainZoom = Math.max(...m.terrain.zooms);
      if (m.imagery?.zooms?.length) maxImageryZoom = Math.max(...m.imagery.zooms);
      sites = (m.areas.sites ?? []).map((s) => {
        const a = enu.toLocal({ lat: s.box[2], lon: s.box[1] }), b = enu.toLocal({ lat: s.box[0], lon: s.box[3] });
        return { ...s, bounds: { minX: a.x, maxX: b.x, minZ: a.z, maxZ: b.z } };
      });
      buildingCells = (m.buildings?.files ?? [])
        .filter((f) => f.count > 0 && !missing.has(f.file))
        .map((f) => ({
          file: f.file,
          bounds: { minX: f.bounds[0], maxX: f.bounds[1], minZ: f.bounds[2], maxZ: f.bounds[3] },
          chunk: null,
          loading: false,
          loaded: false,
        }));
      if (m.areas.far) {
        const farZ = m.terrain?.zooms?.includes(10) ? 10 : Math.min(...(m.terrain?.zooms ?? [10]));
        buildFarMountains(
          enu, m.areas.far, m.areas.near,
          (z, x, y) => loadDem(z, x, y, true),
          (z, x, y) => loadImagery(z, x, y, true),
          farZ,
          backdrop ? () => 0 : opts.roadDistance, // shown only near by: no curvature drop, like the roads
          overcast,
          sites.map((s) => s.box),
          cuts,
        ).then((res) => {
          if (disposed) { res.dispose(); return; }
          tagShadows(res.group);
          farGroup.add(res.group);
          backdrop?.setTerrain(res.group.children);
          farDispose = res.dispose;
          farHeight = res.heightAt;
          farReady = true;
        }, () => { farReady = true; });
      } else {
        farReady = true;
      }
      return m;
    } catch {
      return null;
    } finally {
      manifestLoaded = true;
    }
  })();

  const loadDem = (z: number, x: number, y: number, pin = false): Promise<DecodedDem | null> => {
    const key = `${z}/${x}/${y}`;
    return demCache.get(key, () => {
      const rel = `terrain/${key}.png`;
      if (missing.has(rel)) return Promise.resolve(null);
      return (async () => {
        try {
          const res = await fetch(`${baseUrl}/${rel}`);
          if (!res.ok || res.status === 204) return null;
          const decoded = await decodeTerrariumBlob(await res.blob());
          demLoaded.set(key, decoded);
          return decoded;
        } catch {
          return null;
        }
      })();
    }, pin);
  };

  const loadImagery = (z: number, x: number, y: number, pin = false): Promise<Texture | null> => {
    const key = `${z}/${x}/${y}`;
    return texCache.get(key, () => {
      const rel = `imagery/${key}.jpg`;
      if (missing.has(rel)) return Promise.resolve(null);
      return (async () => {
        try {
          const res = await fetch(`${baseUrl}/${rel}`);
          if (!res.ok || res.status === 204) return null;
          // three.js ignores Texture.flipY for ImageBitmap; flip at decode so north = v 1, as the tile UVs and parent crop assume.
          const bmp = await createImageBitmap(await res.blob(), { imageOrientation: 'flipY' });
          if (disposed) { bmp.close(); return null; }
          const tex = new Texture(bmp);
          tex.colorSpace = SRGBColorSpace;
          tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
          tex.minFilter = LinearFilter;
          tex.magFilter = LinearFilter;
          tex.generateMipmaps = false;
          tex.needsUpdate = true;
          return tex;
        } catch {
          return null;
        }
      })();
    }, pin);
  };

  const findAvailableImagery = async (id: TileId): Promise<{ tex: Texture | null; srcId: TileId }> => {
    const top = siteOf(id)?.imageryZoom ?? maxImageryZoom;
    let cur = id;
    while (cur.z >= 8) {
      const rel = `imagery/${cur.z}/${cur.x}/${cur.y}.jpg`;
      if (cur.z <= top && hasFineImagery(cur, fineBoxes) && !missing.has(rel)) {
        const tex = await loadImagery(cur.z, cur.x, cur.y);
        if (tex) {
          texCache.acquire(`${cur.z}/${cur.x}/${cur.y}`); // held by the tile (or released on bail-out)
          return { tex, srcId: cur };
        }
      }
      cur = { z: cur.z - 1, x: cur.x >> 1, y: cur.y >> 1 };
    }
    return { tex: null, srcId: id };
  };

  const siteOf = (id: TileId): TerrainSite | undefined => {
    // a tile beside the box belongs to the site when the tile of SITE_WHOLE_ZOOM it lies in does
    const dz = Math.max(0, id.z - SITE_WHOLE_ZOOM);
    const box = tileGeoBbox({ z: id.z - dz, x: id.x >> dz, y: id.y >> dz });
    return bboxesOverlap(tileGeoBbox(id), manifest!.areas!.near) ? undefined : sites.find((s) => bboxesOverlap(box, s.box));
  };

  /** The elevation tile `id`, or the nearest coarser one that exists. */
  const findDem = async (id: TileId): Promise<{ dem: DecodedDem | null; demId: TileId }> => {
    const zooms = manifest?.terrain?.zooms;
    for (let z = id.z; z >= 8; z--) {
      if (z < id.z && zooms && !zooms.includes(z)) continue;
      const demId = { z, x: id.x >> (id.z - z), y: id.y >> (id.z - z) }, dem = await loadDem(demId.z, demId.x, demId.y);
      if (dem) return { dem, demId };
    }
    return { dem: null, demId: id };
  };

  const requestTile = (id: TileId, bounds: TileBoundsLocal): void => {
    const key = `${id.z}/${id.x}/${id.y}`;
    if (activeTiles.has(key) || pendingBuild.has(key) || inFlight.has(key) || noLand.has(key)) return;
    inFlight.add(key);
    const dz = Math.max(0, id.z - (siteOf(id)?.terrainZoom ?? maxTerrainZoom));
    const demId: TileId = { z: id.z - dz, x: id.x >> dz, y: id.y >> dz };
    Promise.all([findDem(demId), findAvailableImagery(id)]).then(([{ dem, demId }, img]) => {
      inFlight.delete(key);
      const texKey = img.tex ? `${img.srcId.z}/${img.srcId.x}/${img.srcId.y}` : null;
      if (disposed || !desiredKeys.has(key)) { if (texKey) texCache.release(texKey); return; }
      if (!dem && siteOf(id)) { // no land here: nothing is better than sea level
        noLand.add(key);
        if (texKey) texCache.release(texKey);
        return;
      }
      // Clone UV crop if imagery fell back to a parent tile
      let tex = img.tex;
      const cropped = !!tex && img.srcId.z < id.z;
      if (tex && cropped) {
        const shift = id.z - img.srcId.z;
        const span = 2 ** shift;
        const cloned = tex.clone();
        cloned.repeat.set(1 / span, 1 / span);
        const rx = id.x - (img.srcId.x << shift);
        const ry = id.y - (img.srcId.y << shift);
        cloned.offset.set(rx / span, 1 - (ry + 1) / span);
        cloned.needsUpdate = true;
        tex = cloned;
      }
      pendingBuild.set(key, { id, bounds, dem, demId, tex, texKey, cropped });
    });
  };

  /** Drops a tile's hold on its imagery: disposes its private crop clone, then releases the shared cached texture. */
  const releaseTex = (u: { tex: Texture | null; texKey: string | null; cropped: boolean }): void => {
    if (u.cropped) u.tex?.dispose();
    if (u.texKey) texCache.release(u.texKey);
  };

  const disposeTile = (t: TerrainTileMesh): void => {
    terrainGroup.remove(t.mesh);
    t.geo.dispose();
    t.mat.dispose();
    releaseTex(t);
  };

  const flushBuilds = (): void => {
    let built = 0;
    for (const [key, item] of pendingBuild) {
      if (built >= MAX_BUILD_PER_FRAME) break;
      pendingBuild.delete(key);
      if (!desiredKeys.has(key) || activeTiles.has(key)) { releaseTex(item); continue; }
      const shift = item.id.z - item.demId.z;
      const span = 2 ** shift;
      const ox = item.id.x - (item.demId.x << shift);
      const oy = item.id.y - (item.demId.y << shift);
      const sample = (u: number, v: number): number => {
        if (!item.dem) return 0;
        return sampleBilinear(item.dem, (ox + u) / span, (oy + v) / span);
      };
      const { geo, grid } = buildTileGeometry(item.id, item.bounds, enu, sample, opts.roadHeight);
      const mat = item.tex
        ? new MeshLambertMaterial({ map: item.tex, color: 0xffffff })
        : new MeshLambertMaterial({ color: 0x6f8465 });
      backdrop?.tint(mat);
      const mesh = new Mesh(geo, mat);
      mesh.userData.__noCastShadow = true;
      tagShadows(mesh);
      terrainGroup.add(mesh);
      activeTiles.set(key, { key, id: item.id, bounds: item.bounds, grid, mesh, geo, mat, tex: item.tex, texKey: item.texKey, cropped: item.cropped });
      built++;
      landChanged = true;
    }
  };

  const sampleDemLocal = (x: number, z: number): number => {
    if (opts.toLatLon) {
      const ll = opts.toLatLon({ x, y: 0, z });
      const tc = latLonToTile(ll.lat, ll.lon, maxTerrainZoom);
      const tx = Math.floor(tc.x), ty = Math.floor(tc.y);
      const dem = demLoaded.get(`${maxTerrainZoom}/${tx}/${ty}`);
      if (dem) return Math.max(0, sampleBilinear(dem, tc.x - tx, tc.y - ty));
    }
    return heightAt(x, z) ?? 0;
  };

  const lowGround = lowGroundNearRoads(sampleDemLocal, opts.roadHeight);

  const loadBuildingCell = (cell: BuildingCellState): void => {
    if (cell.loading || cell.loaded) return;
    cell.loading = true;
    (async () => {
      try {
        const res = await fetch(`${baseUrl}/${cell.file}`);
        if (!res.ok || res.status === 204) { cell.loaded = true; return; }
        const raw = (await res.json()) as BuildingInput[];
        if (disposed) return;
        // Preload z14 DEM tiles covering this cell so every building sits accurately on terrain
        if (opts.toLatLon) {
          const corners = [
            opts.toLatLon({ x: cell.bounds.minX, y: 0, z: cell.bounds.minZ }),
            opts.toLatLon({ x: cell.bounds.maxX, y: 0, z: cell.bounds.maxZ }),
          ];
          const t0 = latLonToTile(Math.max(corners[0].lat, corners[1].lat), Math.min(corners[0].lon, corners[1].lon), maxTerrainZoom);
          const t1 = latLonToTile(Math.min(corners[0].lat, corners[1].lat), Math.max(corners[0].lon, corners[1].lon), maxTerrainZoom);
          const dems: Promise<DecodedDem | null>[] = [];
          for (let tx = Math.floor(t0.x); tx <= Math.floor(t1.x); tx++) {
            for (let ty = Math.floor(t0.y); ty <= Math.floor(t1.y); ty++) dems.push(loadDem(maxTerrainZoom, tx, ty));
          }
          await Promise.all(dems);
        }
        if (disposed) return;
        // P14-F5-T7: a building whose middle lies in a fine zone is a town building (its gable rule is stricter)
        if (opts.toLatLon && fineBoxes.length > 0) {
          for (const b of raw) {
            let cx = 0, cz = 0;
            for (let i = 0; i < b.ring.length; i += 2) { cx += b.ring[i]; cz += b.ring[i + 1]; }
            const n = b.ring.length / 2;
            const at = opts.toLatLon({ x: cx / n, y: 0, z: cz / n });
            if (fineBoxes.some((f) => at.lat >= f[0] && at.lat <= f[2] && at.lon >= f[1] && at.lon <= f[3])) b.town = true;
          }
        }
        const filtered = opts.excludeBuilding
          ? raw.filter((b) => {
            let cx = 0, cz = 0;
            const n = b.ring.length / 2;
            for (let i = 0; i < b.ring.length; i += 2) { cx += b.ring[i]; cz += b.ring[i + 1]; }
            return !opts.excludeBuilding!(cx / n, cz / n);
          })
          : raw;
        // Kept per building: the facades are built later, when the DEM tiles of this cell may be gone, on the same ground.
        const baseYs = new Map<BuildingInput, number>();
        const baseYOf = (b: BuildingInput): number => {
          const known = baseYs.get(b);
          if (known !== undefined) return known;
          let minY = Infinity;
          for (let i = 0; i < b.ring.length; i += 2) {
            const y = sampleDemLocal(b.ring[i], b.ring[i + 1]);
            if (y < minY) minY = y;
          }
          const y = Number.isFinite(minY) ? minY : 0;
          baseYs.set(b, y);
          return y;
        };
        // the walls reach under the lowest ground below the footprint: along a bluff that is lower than at its corners
        // (P14-F5-T6: and beside a road cut into the slope, where the ground is drawn down to the road)
        const chunk = createBuildingCellChunk(filtered, baseYOf, (b) => lowestGround(b.ring, lowGround));
        tagShadows(chunk.group);
        facadeLayer.add(filtered, baseYOf);
        buildingsGroup.add(chunk.group);
        // parts held up above the ground (minH, e.g. a skybridge) are left out: a car passes under them
        opts.onBuildings?.(filtered.filter((b) => (b.minH ?? 0) <= 2).map((b) => ({ ring: b.ring, baseY: baseYOf(b), height: resolveBuildingHeight(b) })));
        cell.chunk = chunk;
        cell.loaded = true;
      } catch {
        cell.loaded = true;
      } finally {
        cell.loading = false;
      }
    })();
  };

  const updateBuildings = (cameraPos: Vec3): void => {
    const scale = detail === 'coarse' ? 0.5 : 1;
    const lowDist = 2000 * scale;
    const midDist = 6000 * scale;
    const loadDist = 8000 * scale;
    let visible = 0;
    for (const cell of buildingCells) {
      const d = distToBox(cameraPos.x, cameraPos.z, cell.bounds);
      if (d <= loadDist && !cell.loaded && !cell.loading) loadBuildingCell(cell);
      if (!cell.chunk) continue;
      const showLow = d <= lowDist;
      const showMid = d <= midDist;
      const showHigh = d <= 25_000;
      if (cell.chunk.low.mesh) { cell.chunk.low.mesh.visible = showLow; if (showLow) visible += cell.chunk.low.count; }
      if (cell.chunk.mid.mesh) { cell.chunk.mid.mesh.visible = showMid; if (showMid) visible += cell.chunk.mid.count; }
      if (cell.chunk.high.mesh) { cell.chunk.high.mesh.visible = showHigh; if (showHigh) visible += cell.chunk.high.count; }
    }
    buildingCount = visible;
    facadeLayer.update(cameraPos.x, cameraPos.z, FACADE_RADIUS_M * scale);
  };

  /** A part of the coarse terrain that belongs to a site is drawn until the finer tiles there are. */
  const coarseDrawn = ({ site, tile }: { site: number; tile?: string }): boolean => !(tile ? activeTiles.has(tile) : covered[site]);

  const update = (cameraPos: Vec3, eye: Vec3 = cameraPos): void => {
    lastFocus = cameraPos;
    lastEye = eye;
    skyDome.position.set(cameraPos.x, 0, cameraPos.z);
    backdrop?.update(eye);
    waterPlane.visible = !backdrop?.coversSea();
    if (disposed || !manifestLoaded || !cacheAvailable || !manifest?.areas?.near) return;
    const leaves = selectQuadtreeTiles(cameraPos, enu, {
      nearBbox: manifest.areas.near,
      fineBboxes: fineBoxes,
      detail,
      minZoom: 11,
      maxZoom: Math.min(16, maxImageryZoom),
    });
    for (const [k, s] of sites.entries()) {
      siteTiles[k] = [];
      if (distToBox(cameraPos.x, cameraPos.z, s.bounds) > (s.reachM ?? SITE_REACH_M)) continue;
      const own = selectQuadtreeTiles(cameraPos, enu, { nearBbox: s.box, detail: detail === 'fine' ? 'medium' : detail, minZoom: 11, maxZoom: 16, wholeZoom: SITE_WHOLE_ZOOM });
      leaves.push(...own);
      siteTiles[k] = own.map((t) => `${t.z}/${t.x}/${t.y}`);
    }
    if (sites.length) leaves.sort((a, b) => a.dist - b.dist);
    const nextDesired = new Set<string>();
    const nextReady = new Set<string>();
    for (const leaf of leaves) {
      const k = `${leaf.z}/${leaf.x}/${leaf.y}`;
      nextDesired.add(k);
      if (leaf.dist <= readyRadius) nextReady.add(k);
    }
    desiredKeys = nextDesired;
    for (const k of noLand) if (!desiredKeys.has(k)) noLand.delete(k);
    readyKeys = nextReady;
    hasUpdated = true;

    // Queue missing tiles (nearest first, since leaves are sorted by dist)
    for (const leaf of leaves) requestTile(leaf, leaf.bounds);

    // Build at most MAX_BUILD_PER_FRAME tiles per frame
    flushBuilds();

    // Keep an old LOD until the tiles replacing it are built, then swap (no terrain gap while loading).
    const removable = new Set(selectRemovableTiles(activeTiles.keys(), desiredKeys));
    for (const [k, tile] of activeTiles) {
      if (desiredKeys.has(k)) continue;
      if (removable.has(k)) {
        disposeTile(tile);
        activeTiles.delete(k);
        landChanged = true;
      } else {
        // overlaps its replacement for a few frames: let the new tile win the depth test
        tile.mat.polygonOffset = true;
        tile.mat.polygonOffsetFactor = 1;
        tile.mat.polygonOffsetUnits = 1;
      }
    }
    // The coarse terrain of a site goes when its own tiles are built, and comes back when the camera leaves. A tile without land
    // is not waited for: `findDem` has tried the coarse terrain's own zoom too, so there is none in that place either.
    const done = { has: (key: string): boolean => activeTiles.has(key) || noLand.has(key) };
    siteTiles.forEach((own, k) => { covered[k] = siteCovered(covered[k] ?? false, own, done); });
    if (sites.length) {
      farGroup.traverse((m) => {
        const part = m.userData as { site?: number; tile?: string };
        if (part.site !== undefined) m.visible = coarseDrawn(part as { site: number; tile?: string });
      });
    }
    updateBuildings(cameraPos);
    if (landChanged && pendingBuild.size === 0 && inFlight.size === 0) {
      landChanged = false;
      opts.onLandChanged?.();
    }
  };

  /** The height of the drawn triangles: a tile is a tilted, slightly bent square on the map, so the point is looked up in tile coordinates. */
  const heightAt = (x: number, z: number): number | null => {
    if (opts.toLatLon) {
      const ll = opts.toLatLon({ x, y: 0, z }), top = latLonToTile(ll.lat, ll.lon, TOP_ZOOM);
      for (let zoom = TOP_ZOOM; zoom >= 11; zoom--) {
        const k = 2 ** (TOP_ZOOM - zoom), tx = top.x / k, ty = top.y / k, tile = activeTiles.get(`${zoom}/${Math.floor(tx)}/${Math.floor(ty)}`);
        if (tile) return gridHeight((i) => tile.grid[i], SEG, tx - Math.floor(tx), ty - Math.floor(ty));
      }
      return null;
    }
    let best: TerrainTileMesh | null = null;
    for (const tile of activeTiles.values()) {
      const b = tile.bounds;
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
      if (!best || tile.id.z > best.id.z) best = tile;
    }
    if (!best) return null;
    const { grid, bounds: b } = best;
    return gridHeight((i) => grid[i], SEG, (x - b.minX) / Math.max(1e-6, b.maxX - b.minX), (z - b.minZ) / Math.max(1e-6, b.maxZ - b.minZ));
  };

  const coarseHeightAt = (x: number, z: number): number | null => {
    if (!farHeight || !opts.toLatLon) return null;
    const ll = opts.toLatLon({ x, y: 0, z }), top = latLonToTile(ll.lat, ll.lon, TOP_ZOOM);
    const part = coarsePart((z) => ({ z, x: Math.floor(top.x / 2 ** (TOP_ZOOM - z)), y: Math.floor(top.y / 2 ** (TOP_ZOOM - z)) }), sites.map((s) => s.box));
    return part && !coarseDrawn(part) ? null : farHeight(ll.lat, ll.lon);
  };

  const progress = (): number => {
    if (!manifestLoaded) return 0;
    if (!cacheAvailable) return 1;
    const nearBld = buildingCells.filter((c) => distToBox(lastFocus.x, lastFocus.z, c.bounds) <= readyRadius);
    const total = readyKeys.size + nearBld.length + 1;
    if (total <= 1) return farReady && hasUpdated ? 1 : 0;
    let loaded = farReady ? 1 : 0;
    for (const k of readyKeys) if (activeTiles.has(k) || noLand.has(k)) loaded++;
    for (const c of nearBld) if (c.loaded) loaded++;
    return loaded / total;
  };

  const ready = (): boolean => {
    if (!manifestLoaded) return false;
    if (!cacheAvailable) return true;
    if (!farReady || !hasUpdated) return false;
    for (const k of readyKeys) if (!activeTiles.has(k) && !noLand.has(k)) return false;
    for (const c of buildingCells) {
      if (distToBox(lastFocus.x, lastFocus.z, c.bounds) <= readyRadius && !c.loaded) return false;
    }
    return true;
  };

  const stats = (): SceneryStats => ({
    ready: ready(),
    tiles: activeTiles.size,
    buildings: buildingCount,
    landmarks: landmarkCount,
  });

  // Trigger initial update as soon as manifest loads
  manifestPromise.then(() => { if (!disposed) update(lastFocus, lastEye); });

  return {
    object3d: root,
    manifestPromise,
    update,
    heightAt,
    coarseHeightAt,
    setDetail(zone) {
      if (detail === zone) return;
      detail = zone;
      if (!disposed && manifestLoaded && cacheAvailable) update(lastFocus, lastEye);
    },
    ready,
    progress,
    stats,
    addLayer(obj, counts) {
      if (obj) {
        tagShadows(obj as Group);
        root.add(obj as Group);
      }
      if (counts?.buildings !== undefined) buildingCount = counts.buildings;
      if (counts?.landmarks !== undefined) landmarkCount = counts.landmarks;
    },
    fromAbove(on) {
      backdrop?.fromAbove(on);
    },
    setPlainGround(boxes) {
      cuts.forEach((c, i) => {
        const b = boxes[i];
        if (b) c.set(b.minX, b.minZ, b.maxX, b.maxZ); else c.set(1, 1, 0, 0);
      });
    },
    setCounts(counts) {
      if (counts.buildings !== undefined) buildingCount = counts.buildings;
      if (counts.landmarks !== undefined) landmarkCount = counts.landmarks;
    },
    loadDem: (z, x, y) => loadDem(z, x, y, true),
    loadImagery: (z, x, y) => loadImagery(z, x, y, true),
    dispose() {
      disposed = true;
      farDispose?.();
      backdrop?.dispose();
      skyDome.geometry.dispose();
      (skyDome.material as MeshLambertMaterial).dispose();
      waterPlane.geometry.dispose();
      (waterPlane.material as MeshLambertMaterial).dispose();
      for (const tile of activeTiles.values()) disposeTile(tile);
      activeTiles.clear();
      for (const item of pendingBuild.values()) releaseTex(item);
      pendingBuild.clear();
      texCache.clear();
      demCache.clear();
      for (const cell of buildingCells) { cell.chunk?.dispose(); cell.chunk = null; }
      facadeLayer.dispose();
    },
  };
}
