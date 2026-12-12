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
} from 'three';
import type { LatLon } from '../geo';
import type { Vec3 } from '../sim';
import { latLonToTile, tileToLatLon, type GeoBbox, type TileProjector } from './tiles';

export const EARTH_RADIUS_M = 6_371_000;
export const RAINIER_SUMMIT = { lat: 46.8523, lon: -121.7603, alt: 4392 } as const;

/** Earth-curvature vertical drop (m) at horizontal distance `distM` (m). */
export function curvatureDrop(distM: number): number {
  return (distM * distM) / (2 * EARTH_RADIUS_M);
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
  return mesh;
}

/** Large flat water plane at sea level covering Puget Sound and lakes. */
export function createWaterPlane(): Mesh {
  const geo = new PlaneGeometry(320_000, 320_000);
  geo.rotateX(-Math.PI / 2);
  const mat = new MeshBasicMaterial({ color: 0x3b7294, fog: true });
  const mesh = new Mesh(geo, mat);
  mesh.position.y = -0.6;
  return mesh;
}

const FAR_SEG = 40; // ~600 m spacing across a ~25 km z10 tile
const FAR_VERTS = FAR_SEG + 1;

/**
 * Builds the coarse far-mountain terrain group from z10 cached DEM & imagery tiles over `farBbox`.
 * Vertices inside `nearBbox` are recessed by 40 m so high-res near tiles sit cleanly on top.
 */
export async function buildFarMountains(
  enu: TileProjector,
  farBbox: GeoBbox,
  nearBbox: GeoBbox,
  loadDem: (z: number, x: number, y: number) => Promise<FarDem | null>,
  loadImagery: (z: number, x: number, y: number) => Promise<Texture | null>,
  farZoom = 10,
): Promise<{ group: Group; dispose(): void }> {
  const group = new Group();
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
            let y = rawY <= 0.5 ? -2 : rawY - curvatureDrop(d);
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
        for (let r = 0; r < FAR_SEG; r++) {
          for (let c = 0; c < FAR_SEG; c++) {
            const a = r * FAR_VERTS + c, b = a + 1, d = a + FAR_VERTS, e = d + 1;
            indices.push(a, d, b, b, d, e);
          }
        }
        const geo = new BufferGeometry();
        geo.setAttribute('position', new BufferAttribute(positions, 3));
        geo.setAttribute('uv', new BufferAttribute(uvs, 2));
        geo.setAttribute('color', new BufferAttribute(colors, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        const mat = new MeshLambertMaterial({
          vertexColors: true,
          map: tex ?? null,
          fog: false,
        });
        const mesh = new Mesh(geo, mat);
        group.add(mesh);
        disposables.push(geo, mat);
      })());
    }
  }
  await Promise.all(tasks);
  return {
    group,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
