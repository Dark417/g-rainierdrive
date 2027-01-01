// Pure tile & building-grid planning for `npm run fetch:scenery` (Tasks P2-7). No network or disk I/O here.
import { lonLatToTile } from './tiles';

/** [south, west, north, east] in WGS84 degrees. */
export type Bbox = [number, number, number, number];

export interface SceneryAreasConfig {
  origin: [number, number];
  near: Bbox;
  far: Bbox;
  fine: Record<string, Bbox>;
  /** Further places with near terrain, up to the given zooms (P10-F10-T4): about 40 x 40 km each, no buildings. `reachM`: loaded from this far away (default 32 km). */
  sites?: Record<string, { box: Bbox; terrain: number[]; imagery: number[]; reachM?: number }>;
  terrain: { far: number[]; near: number[] };
  imagery: { far: number[]; near: number[]; fine: number[] };
  buildings: { cellDeg: number; roadRadiusM: number; tallMinM: number };
}

export interface TileCoord {
  z: number;
  x: number;
  y: number;
}

export interface SceneryPlan {
  terrain: TileCoord[];
  imagery: TileCoord[];
  buildingCells: { id: string; bbox: Bbox }[];
}

/** Every Web Mercator tile intersecting `bbox` at zoom `z`, sorted by x then y. */
export function tilesForBbox(bbox: Bbox, z: number): TileCoord[] {
  const [south, west, north, east] = bbox;
  const nw = lonLatToTile(north, west, z);
  const se = lonLatToTile(south, east, z);
  const n = 2 ** z;
  const x0 = Math.max(0, Math.floor(nw.x));
  const x1 = Math.min(n - 1, Math.floor(se.x));
  const y0 = Math.max(0, Math.floor(nw.y));
  const y1 = Math.min(n - 1, Math.floor(se.y));
  const out: TileCoord[] = [];
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) out.push({ z, x, y });
  }
  return out;
}

function dedupeTiles(list: TileCoord[]): TileCoord[] {
  const seen = new Set<string>();
  const out: TileCoord[] = [];
  for (const t of list) {
    const k = `${t.z}/${t.x}/${t.y}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  out.sort((a, b) => a.z - b.z || a.x - b.x || a.y - b.y);
  return out;
}

/** Splits `bbox` into deterministic cells of at most `cellDeg` degrees on each side. */
export function splitCells(bbox: Bbox, cellDeg: number): { id: string; bbox: Bbox }[] {
  const [south, west, north, east] = bbox;
  const rows = Math.max(1, Math.ceil((north - south) / cellDeg));
  const cols = Math.max(1, Math.ceil((east - west) / cellDeg));
  const dLat = (north - south) / rows;
  const dLon = (east - west) / cols;
  const out: { id: string; bbox: Bbox }[] = [];
  for (let r = 0; r < rows; r++) {
    const s = +(south + r * dLat).toFixed(6);
    const n = r === rows - 1 ? north : +(south + (r + 1) * dLat).toFixed(6);
    for (let c = 0; c < cols; c++) {
      const w = +(west + c * dLon).toFixed(6);
      const e = c === cols - 1 ? east : +(west + (c + 1) * dLon).toFixed(6);
      out.push({ id: `r${r}_c${c}`, bbox: [s, w, n, e] });
    }
  }
  return out;
}

/** Builds the complete, deduplicated tile and building-cell download plan from `cfg`. */
export function planScenery(cfg: SceneryAreasConfig): SceneryPlan {
  const terrain: TileCoord[] = [];
  for (const z of cfg.terrain.far) terrain.push(...tilesForBbox(cfg.far, z));
  for (const z of cfg.terrain.near) terrain.push(...tilesForBbox(cfg.near, z));

  const imagery: TileCoord[] = [];
  for (const z of cfg.imagery.far) imagery.push(...tilesForBbox(cfg.far, z));
  for (const z of cfg.imagery.near) imagery.push(...tilesForBbox(cfg.near, z));
  for (const z of cfg.imagery.fine) {
    for (const box of Object.values(cfg.fine)) imagery.push(...tilesForBbox(box, z));
  }

  for (const s of Object.values(cfg.sites ?? {})) {
    for (const z of s.terrain) terrain.push(...tilesForBbox(s.box, z));
    for (const z of s.imagery) imagery.push(...tilesForBbox(s.box, z));
  }

  return {
    terrain: dedupeTiles(terrain),
    imagery: dedupeTiles(imagery),
    buildingCells: splitCells(cfg.near, cfg.buildings.cellDeg),
  };
}

const RESIDENTIAL = new Set(['residential', 'house', 'apartments', 'detached', 'terrace', 'semidetached_house', 'bungalow', 'dormitory']);
const COMMERCIAL = new Set(['commercial', 'retail', 'office', 'industrial', 'warehouse', 'hotel', 'supermarket', 'civic', 'public', 'hospital', 'university', 'school', 'transportation']);

/** Parses an OSM height string (metres or feet) to metres, or null when missing/invalid. */
export function parseHeightMeters(raw: string | undefined): number | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  const ft = /^([0-9.]+)\s*(?:'|ft|feet)$/.exec(s);
  if (ft) { const v = parseFloat(ft[1]) * 0.3048; return Number.isFinite(v) && v > 0 ? v : null; }
  const m = /^([0-9.]+)\s*(?:m|meters|metres)?$/.exec(s);
  if (m) { const v = parseFloat(m[1]); return Number.isFinite(v) && v > 0 ? v : null; }
  return null;
}

/** Default building height in metres from OSM `building` tag when neither height nor levels is present. */
export function defaultBuildingHeight(kind: string): number {
  if (RESIDENTIAL.has(kind)) return 7;
  if (COMMERCIAL.has(kind)) return 12;
  return 9;
}

/** Resolves height and min-height in metres from OSM building tags (Tasks P2-7). */
/** The optional cache fields of P14-F4-T1: only the tags the way has, trimmed and lower case. */
export function buildingTags(tags: Record<string, string> | undefined): { roofShape?: string; material?: string; colour?: string } {
  const t = tags ?? {};
  const out: { roofShape?: string; material?: string; colour?: string } = {};
  const val = (k: string): string | undefined => {
    const v = (t[k] ?? '').trim().toLowerCase();
    return v ? v : undefined;
  };
  const roofShape = val('roof:shape'), material = val('building:material'), colour = val('building:colour');
  if (roofShape) out.roofShape = roofShape;
  if (material) out.material = material;
  if (colour) out.colour = colour;
  return out;
}

export function buildingHeights(tags: Record<string, string> | undefined): { h: number; minH: number; kind: string } {
  const t = tags ?? {};
  const kind = t.building || 'yes';
  const hTag = parseHeightMeters(t.height);
  const levels = parseFloat(t['building:levels'] ?? '');
  const h = hTag ?? (Number.isFinite(levels) && levels > 0 ? levels * 3.2 : defaultBuildingHeight(kind));
  const minTag = parseHeightMeters(t.min_height);
  const minLevels = parseFloat(t['building:min_level'] ?? '');
  const minH = minTag ?? (Number.isFinite(minLevels) && minLevels > 0 ? minLevels * 3.2 : 0);
  return { h: Math.round(h * 10) / 10, minH: Math.round(minH * 10) / 10, kind };
}
