// Far mountains (Rainier, Olympics, Mt Baker), earth curvature drop, water plane, and sky gradient (Tasks P2-10).
// Pure math helpers (`curvatureDrop`, `farPoint`, `elevationAngle`) run in Node without DOM.
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SphereGeometry,
  Texture,
  Vector4,
} from 'three';
import type { LatLon } from '../geo';
import type { Vec3 } from '../sim';
import { SITE_WHOLE_ZOOM, bboxesOverlap, gridHeight, latLonToTile, tileGeoBbox, tileToLatLon, type GeoBbox, type TileId, type TileProjector } from './tiles';

export const EARTH_RADIUS_M = 6_371_000;
export const RAINIER_SUMMIT = { lat: 46.8523, lon: -121.7603, alt: 4392 } as const;

/** Earth-curvature vertical drop (m) at horizontal distance `distM` (m). */
export function curvatureDrop(distM: number): number {
  return (distM * distM) / (2 * EARTH_RADIUS_M);
}

/** Within this distance (m) of a road the far terrain keeps no curvature drop, so it shares the road's height datum. */
export const ROAD_FLAT_M = 2_000;
/** From this distance (m) from any road the full curvature drop applies; between ROAD_FLAT_M and here it blends (smoothstep). */
export const ROAD_BLEND_END_M = 8_000;
const ROAD_CELL_M = 1_000;

/** Curvature drop at `distM` from the origin, faded out near roads: 0 at `roadDistM` <= ROAD_FLAT_M, full from ROAD_BLEND_END_M. */
export function roadBlendedDrop(distM: number, roadDistM: number): number {
  const t = Math.min(1, Math.max(0, (roadDistM - ROAD_FLAT_M) / (ROAD_BLEND_END_M - ROAD_FLAT_M)));
  return curvatureDrop(distM) * t * t * (3 - 2 * t);
}

/**
 * Cheap approximate distance-to-nearest-road query: roads are marked on a 1 km grid, a distance field out to
 * ROAD_BLEND_END_M is stamped once (cell centre to cell centre), and queries bilinearly interpolate it.
 * Beyond the field (no stamped centre around the point) the result is Infinity; at its edge, missing centres count as ROAD_BLEND_END_M. Accuracy is about one cell (1 km).
 */
export function createRoadDistance(polylines: Iterable<ReadonlyArray<{ x: number; z: number }>>): (x: number, z: number) => number {
  const key = (cx: number, cz: number): number => (cx + 32768) * 65536 + (cz + 32768);
  const marked = new Set<number>();
  for (const pts of polylines) {
    for (let k = 0; k < pts.length; k++) {
      const b = pts[k];
      const a = k > 0 ? pts[k - 1] : b;
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (ROAD_CELL_M / 2)));
      for (let i = 1; i <= n; i++) {
        const f = i / n;
        marked.add(key(Math.floor((a.x + (b.x - a.x) * f) / ROAD_CELL_M), Math.floor((a.z + (b.z - a.z) * f) / ROAD_CELL_M)));
      }
    }
  }
  const R = Math.ceil(ROAD_BLEND_END_M / ROAD_CELL_M) + 1;
  const field = new Map<number, number>();
  for (const m of marked) {
    const mx = Math.floor(m / 65536) - 32768, mz = (m % 65536) - 32768;
    for (let dx = -R; dx <= R; dx++) {
      for (let dz = -R; dz <= R; dz++) {
        const d = Math.hypot(dx, dz) * ROAD_CELL_M;
        const kk = key(mx + dx, mz + dz);
        const cur = field.get(kk);
        if (cur === undefined || d < cur) field.set(kk, d);
      }
    }
  }
  return (x, z) => {
    // Cell centres sit at (c + 0.5) * cell; interpolate between the four surrounding centres.
    const gx = x / ROAD_CELL_M - 0.5, gz = z / ROAD_CELL_M - 0.5;
    const cx = Math.floor(gx), cz = Math.floor(gz);
    const fx = gx - cx, fz = gz - cz;
    const s00 = field.get(key(cx, cz)), s10 = field.get(key(cx + 1, cz));
    const s01 = field.get(key(cx, cz + 1)), s11 = field.get(key(cx + 1, cz + 1));
    if (s00 === undefined && s10 === undefined && s01 === undefined && s11 === undefined) return Infinity;
    // At the field's edge a missing centre counts as ROAD_BLEND_END_M (full drop), so no Infinity enters the lerp (NaN).
    const v = (s: number | undefined): number => s ?? ROAD_BLEND_END_M;
    const lerp = (a: number, b: number, t: number): number => (a === b ? a : a + (b - a) * t);
    return lerp(lerp(v(s00), v(s10), fx), lerp(v(s01), v(s11), fx), fz);
  };
}

/** Local 3D position of a distant peak/point with earth curvature subtracted from `alt`. */
export function farPoint(enu: TileProjector, p: LatLon & { alt: number }): Vec3 {
  const local = enu.toLocal({ lat: p.lat, lon: p.lon });
  const d = Math.hypot(local.x, local.z);
  return { x: local.x, y: p.alt - curvatureDrop(d), z: local.z };
}

/** Vertical elevation angle (radians, positive = above horizon) from `from` looking toward `to`. */
export function elevationAngle(from: Vec3, to: Vec3): number {
  return Math.atan2(to.y - from.y, Math.hypot(to.x - from.x, to.z - from.z));
}

export interface FarDem {
  w: number;
  h: number;
  heights: Float32Array;
}

function sampleDem(dem: FarDem, u: number, v: number): number {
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

/** Creates a vertex-coloured horizon-to-zenith sky dome (radius 205 km, fog-free). */
export function createSkyDome(): Mesh {
  const geo = new SphereGeometry(205_000, 32, 20);
  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const horizon = new Color(0xc7ddf2);
  const mid = new Color(0x76ade0);
  const zenith = new Color(0x3a74ba);
  const below = new Color(0x5d8aa8);
  const tmp = new Color();

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 205_000;
    if (y < 0) {
      tmp.copy(horizon).lerp(below, Math.min(1, -y * 4));
    } else if (y < 0.25) {
      tmp.copy(horizon).lerp(mid, y / 0.25);
    } else {
      tmp.copy(mid).lerp(zenith, Math.min(1, (y - 0.25) / 0.75));
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new BufferAttribute(colors, 3));
  const mat = new MeshBasicMaterial({ vertexColors: true, side: BackSide, depthWrite: false, fog: false });
  const mesh = new Mesh(geo, mat);
  mesh.renderOrder = -10;
  mesh.userData = { daylight: 'sky', clearOnly: true };
  return mesh;
}

/** Large flat water plane at sea level covering Puget Sound and lakes. */
export function createWaterPlane(): Mesh {
  const geo = new PlaneGeometry(320_000, 320_000);
  geo.rotateX(-Math.PI / 2);
  const mat = new MeshBasicMaterial({ color: 0x3b7294, fog: true });
  const mesh = new Mesh(geo, mat);
  mesh.position.y = -0.6;
  mesh.userData = { daylight: 'sky' };
  return mesh;
}

/** At most this many squares of the far terrain can be pressed down (the 7 x 7 road chunks that may be loaded at once). */
export const MAX_CUTS = 49;
/** The coarse points in such a square and one grid step round it sink this far (m): its errors beside mountain roads reach 100 m. */
const SINK_M = 150;
const SINK_RIM_M = 620;
/** Squares (minX, minZ, maxX, maxZ) where the game draws its own plain ground; unused ones are empty. */
export const createCuts = (): Vector4[] => Array.from({ length: MAX_CUTS }, () => new Vector4(1, 1, 0, 0));

/** Presses the terrain down under the squares in `cuts`, where the coarse points would stand above the road. Not cut out: one would look under its rim, at the sea. */
function sinkUnderGround(mat: MeshLambertMaterial, cuts: Vector4[]): void {
  const own = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    own.call(mat, s, r);
    s.uniforms.cuts = { value: cuts };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 cuts[${MAX_CUTS}];`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
for (int i = 0; i < ${MAX_CUTS}; i++) {
  if (cuts[i].x > cuts[i].z) break;
  if (all(greaterThanEqual(position.xz, cuts[i].xy - ${SINK_RIM_M}.0)) && all(lessThanEqual(position.xz, cuts[i].zw + ${SINK_RIM_M}.0))) { transformed.y -= ${SINK_M}.0; break; }
}`);
  };
}

/** How far (m) the shader above presses down a coarse point at x, z. */
function sunkBy(cuts: Vector4[], x: number, z: number): number {
  for (const c of cuts) {
    if (c.x > c.z) break;
    if (x >= c.x - SINK_RIM_M && z >= c.y - SINK_RIM_M && x <= c.z + SINK_RIM_M && z <= c.w + SINK_RIM_M) return SINK_M;
  }
  return 0;
}

/** Clear weather: no fog (it would hide the mountains); rain and fog (`overcast` = 1): the fog of everything else. */
function fogWhenOvercast(mat: MeshLambertMaterial, overcast: { value: number }): void {
  mat.onBeforeCompile = (s) => {
    s.uniforms.overcast = overcast;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float overcast;')
      .replace('#include <fog_fragment>', 'if (overcast > 0.5) {\n#include <fog_fragment>\n}');
  };
}

const FAR_CELLS = 40; // ~600 m spacing across a ~25 km z10 tile

/**
 * Builds the coarse far-mountain terrain group from z10 cached DEM & imagery tiles over `farBbox`.
 * With `roadDistance`, the curvature drop fades out near roads so the terrain matches the road height datum.
 * The mountains take fog only while `overcast` is 1 (rain and fog).
 * Triangles where one of `sites` has its own terrain go to child meshes of their tile, hidden while that is drawn: 600 m apart,
 * these points miss the real ground by 100 m and more there. `userData.site` = the site's index; `userData.tile` = the tile
 * of zoom 11 they lie in, for those beyond the site's box, which are only covered while that tile itself is drawn.
 * Vertices inside `nearBbox` are recessed by 40 m so high-res near tiles sit cleanly on top.
 */
export async function buildFarMountains(
  enu: TileProjector,
  farBbox: GeoBbox,
  nearBbox: GeoBbox,
  loadDem: (z: number, x: number, y: number) => Promise<FarDem | null>,
  loadImagery: (z: number, x: number, y: number) => Promise<Texture | null>,
  farZoom = 10,
  roadDistance?: (x: number, z: number) => number,
  overcast: { value: number } = { value: 0 },
  sites: readonly GeoBbox[] = [],
  cuts?: Vector4[],
): Promise<{ group: Group; heightAt(lat: number, lon: number): number | null; dispose(): void }> {
  const group = new Group();
  // whole cells in every tile of SITE_WHOLE_ZOOM, so that the sites' borders run between cells
  const whole = 2 ** Math.max(0, SITE_WHOLE_ZOOM - farZoom), FAR_SEG = Math.ceil(FAR_CELLS / whole) * whole, FAR_VERTS = FAR_SEG + 1;
  const points = new Map<string, Float32Array>(); // the positions of every drawn tile
  const disposables: { dispose(): void }[] = [];

  const [south, west, north, east] = farBbox;
  const nw = latLonToTile(north, west, farZoom);
  const se = latLonToTile(south, east, farZoom);
  const x0 = Math.floor(nw.x), x1 = Math.floor(se.x);
  const y0 = Math.floor(nw.y), y1 = Math.floor(se.y);

  const [nS, nW, nN, nE] = nearBbox;
  const waterCol = new Color(0x3b7294);
  const hazeCol = new Color(0x9bb7d1);
  const snowCol = new Color(0xf4f7fc);
  const baseCol = new Color(0xffffff);
  const tmp = new Color();

  const tasks: Promise<void>[] = [];
  for (let tx = x0; tx <= x1; tx++) {
    for (let ty = y0; ty <= y1; ty++) {
      tasks.push((async () => {
        const [dem, tex] = await Promise.all([loadDem(farZoom, tx, ty), loadImagery(farZoom, tx, ty)]);
        if (!dem) return;
        const positions = new Float32Array(FAR_VERTS * FAR_VERTS * 3);
        const uvs = new Float32Array(FAR_VERTS * FAR_VERTS * 2);
        const colors = new Float32Array(FAR_VERTS * FAR_VERTS * 3);
        let maxElev = -Infinity;

        for (let row = 0; row < FAR_VERTS; row++) {
          const v = row / FAR_SEG;
          for (let col = 0; col < FAR_VERTS; col++) {
            const u = col / FAR_SEG;
            const ll = tileToLatLon(tx + u, ty + v, farZoom);
            const p = enu.toLocal(ll);
            const rawY = sampleDem(dem, u, v);
            const d = Math.hypot(p.x, p.z);
            let y = rawY <= 0.5 ? -2 : rawY - (roadDistance ? roadBlendedDrop(d, roadDistance(p.x, p.z)) : curvatureDrop(d));
            const inNear = ll.lat >= nS && ll.lat <= nN && ll.lon >= nW && ll.lon <= nE;
            if (inNear) y -= 45;
            if (rawY > maxElev) maxElev = rawY;

            const i = row * FAR_VERTS + col;
            positions[i * 3] = p.x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = p.z;
            uvs[i * 2] = u;
            uvs[i * 2 + 1] = 1 - v;

            // Atmospheric perspective: snow peaks stay crisp bright white, mid-elevation hills haze gently with distance.
            if (rawY <= 1) {
              tmp.copy(waterCol);
            } else if (rawY >= 2000) {
              const snowMix = Math.min(1, (rawY - 2000) / 1000);
              tmp.copy(baseCol).lerp(snowCol, snowMix);
              tmp.lerp(hazeCol, Math.min(0.18, d / 400_000));
            } else {
              const haze = Math.min(0.45, Math.max(0, (d - 15_000) / 160_000));
              tmp.copy(tex ? baseCol : new Color(0x63785f)).lerp(hazeCol, haze);
            }
            colors[i * 3] = tmp.r;
            colors[i * 3 + 1] = tmp.g;
            colors[i * 3 + 2] = tmp.b;
          }
        }
        // Skip purely flat ocean tiles far from land
        if (maxElev <= 1) return;

        const indices: number[] = [];
        const ofSite = new Map<string, { site: number; tile?: string; list: number[] }>();
        for (let r = 0; r < FAR_SEG; r++) {
          for (let c = 0; c < FAR_SEG; c++) {
            const a = r * FAR_VERTS + c, b = a + 1, d = a + FAR_VERTS, e = d + 1;
            let list = indices;
            if (sites.length) {
              const at = (z: number): TileId => ({ z, x: Math.floor((tx + (c + 0.5) / FAR_SEG) * 2 ** (z - farZoom)), y: Math.floor((ty + (r + 0.5) / FAR_SEG) * 2 ** (z - farZoom)) });
              const coarse = at(11), box = tileGeoBbox(coarse), site = sites.findIndex((s) => bboxesOverlap(box, s));
              if (site >= 0) {
                const tile = bboxesOverlap(tileGeoBbox(at(SITE_WHOLE_ZOOM)), sites[site]) ? undefined : `11/${coarse.x}/${coarse.y}`;
                const key = `${site} ${tile}`;
                if (!ofSite.has(key)) ofSite.set(key, { site, tile, list: [] });
                list = ofSite.get(key)!.list;
              }
            }
            list.push(a, d, b, b, d, e);
          }
        }
        const geo = new BufferGeometry();
        geo.setAttribute('position', new BufferAttribute(positions, 3));
        points.set(`${tx}/${ty}`, positions);
        geo.setAttribute('uv', new BufferAttribute(uvs, 2));
        geo.setAttribute('color', new BufferAttribute(colors, 3));
        geo.setIndex([...indices, ...[...ofSite.values()].flatMap((o) => o.list)]);
        geo.computeVertexNormals(); // from all triangles: no seam in the light round a site
        const mat = new MeshLambertMaterial({
          vertexColors: true,
          map: tex ?? null,
        });
        fogWhenOvercast(mat, overcast);
        if (cuts) sinkUnderGround(mat, cuts);
        geo.setIndex(indices);
        const mesh = new Mesh(geo, mat);
        group.add(mesh);
        disposables.push(geo, mat);
        ofSite.forEach(({ list, site, tile }) => {
          const g = new BufferGeometry();
          for (const name of ['position', 'normal', 'uv', 'color']) g.setAttribute(name, geo.getAttribute(name));
          g.setIndex(list);
          const child = new Mesh(g, mat);
          child.userData = { site, tile };
          mesh.add(child);
          disposables.push(g);
        });
      })());
    }
  }
  await Promise.all(tasks);
  return {
    group,
    heightAt(lat, lon) {
      const t = latLonToTile(lat, lon, farZoom), P = points.get(`${Math.floor(t.x)}/${Math.floor(t.y)}`);
      return P ? gridHeight((i) => P[i * 3 + 1] - (cuts ? sunkBy(cuts, P[i * 3], P[i * 3 + 2]) : 0), FAR_SEG, t.x - Math.floor(t.x), t.y - Math.floor(t.y)) : null;
    },
    dispose() {
      points.clear();
      for (const d of disposables) d.dispose();
    },
  };
}
