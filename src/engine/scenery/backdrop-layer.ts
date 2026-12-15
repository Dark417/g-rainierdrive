// P10-F7-T2: the far backdrop in the scene: ridges from BACKDROP_SWAP_M on are curtains (`backdrop.ts`), nearer ones the far
// terrain mesh, where there is one (card C14).
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector2, type Material, type Object3D } from 'three';
import { backdropRegionAt, buildBackdropStrip, type BackdropJson } from './backdrop';
import { curvatureDrop } from './far';
import type { TileProjector } from './tiles';

/** Card C14 = A: real terrain replaces the silhouette from this distance (m). */
export const BACKDROP_SWAP_M = 30_000;
const MOVE_M = 500; // looked at again after the camera moved this far
const KEEP_M = 5_000; // another region must be nearer by this much before it takes over
const BARE_M = 2_000; // without terrain a ridge stays a curtain until this close: the car must not drive through one

/**
 * Earth curvature seen from the camera, less its 70 m at the swap: the terrain mesh carries none, and this way the two
 * have the same height where they take over from each other. Leaves a ridge at most 0.13 degrees too high, less farther out.
 */
export const backdropDrop = (d: number): number => Math.max(0, curvatureDrop(d) - curvatureDrop(BACKDROP_SWAP_M));

/** Snow: up to `most` of this colour from 2,000 to 3,000 m above the sea, by the height of the pixel (a curtain has no vertices there). */
const SNOW = { color: new Color().setRGB(0.8, 0.86, 0.93, SRGBColorSpace), from: 2000, full: 3000, most: 0.7 };

interface Box { minX: number; maxX: number; minZ: number; maxZ: number }
const gapTo = (b: Box, x: number, z: number): number => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));

export interface BackdropLayer {
  readonly group: Group;
  /** The far terrain's tiles; the layer draws what of them lies within BACKDROP_SWAP_M, to the metre and not tile by tile. */
  setTerrain(tiles: readonly Object3D[]): void;
  update(cam: { x: number; z: number }): void;
  region(): string;
  dispose(): void;
}

export function createBackdropLayer(data: BackdropJson, enu: TileProjector): BackdropLayer {
  const group = new Group();
  const mat = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float alt;\nvarying float vAlt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlt = alt;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlt;')
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(${SNOW.color.toArray().map((v) => v.toFixed(4)).join(', ')}), ${SNOW.most} * smoothstep(${SNOW.from}.0, ${SNOW.full}.0, vAlt));`);
  };
  const mesh = new Mesh(new BufferGeometry(), mat);
  mesh.frustumCulled = false; // it goes all the way round
  mesh.userData = { daylight: 'sky', clearOnly: true };
  group.add(mesh);
  let tiles: { obj: Object3D; box: Box }[] = [];
  let region = '';
  let all: Uint32Array = new Uint32Array(0); // the region's triangles, two a segment
  let alts: Float32Array = new Float32Array(0); // of each vertex, above the sea
  let at: { x: number; z: number } | null = null;
  // The one switch: terrain is drawn inside this circle, the silhouettes outside it (a tile is 27 km wide: whole tiles
  // would show a summit 40 km away twice). Shared by the terrain's shader and `real` below.
  const clip = { eye: new Vector2(), radius: BACKDROP_SWAP_M };
  const inside = (x: number, z: number): boolean => Math.hypot(x - clip.eye.x, z - clip.eye.y) < clip.radius;
  const clipTerrain = (m: Material): void => {
    m.userData.clip = clip;
    m.onBeforeCompile = (s) => {
      s.uniforms.clipEye = { value: clip.eye };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlan;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlan = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlan;\nuniform vec2 clipEye;')
        .replace('void main() {', `void main() {\nif (distance(vPlan, clipEye) >= ${clip.radius}.0) discard;`);
    };
    m.needsUpdate = true;
  };

  const show = (id: string): void => {
    region = id;
    const s = buildBackdropStrip(data.regions[id], enu), c = new Color();
    for (let k = 0; k < s.colors.length; k += 3) c.setRGB(s.colors[k], s.colors[k + 1], s.colors[k + 2], SRGBColorSpace).toArray(s.colors, k);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(s.positions, 3));
    geo.setAttribute('color', new BufferAttribute(s.colors, 3));
    geo.setAttribute('alt', new BufferAttribute(s.alts, 1));
    mesh.geometry.dispose();
    mesh.geometry = geo;
    all = s.indices;
    alts = s.alts;
  };

  return {
    group,
    setTerrain(objs) {
      tiles = objs.map((obj) => {
        const g = (obj as Mesh).geometry;
        g.computeBoundingBox();
        clipTerrain((obj as Mesh).material as Material);
        const b = g.boundingBox!;
        return { obj, box: { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z } };
      });
      at = null;
    },
    update(cam) {
      if (at && Math.hypot(cam.x - at.x, cam.z - at.z) < MOVE_M) return;
      at = { x: cam.x, z: cam.z };
      clip.eye.set(cam.x, cam.z);
      const near = backdropRegionAt(data, enu, cam.x, cam.z);
      if (near !== region) {
        const dist = (id: string): number => { const r = data.regions[id], c = enu.toLocal({ lat: r.lat, lon: r.lon }); return Math.hypot(c.x - cam.x, c.z - cam.z); };
        if (!region || dist(near) < dist(region) - KEEP_M) show(near);
      }
      for (const t of tiles) t.obj.visible = gapTo(t.box, cam.x, cam.z) < clip.radius; // (the rest of a tile is clipped)
      const attr = mesh.geometry.getAttribute('position'), P = attr.array;
      for (let v = 0; v < alts.length; v++) P[v * 3 + 1] = alts[v] - backdropDrop(Math.hypot(P[v * 3] - cam.x, P[v * 3 + 2] - cam.z));
      attr.needsUpdate = true;
      /** Whether the ridge point is not drawn as a curtain from here. */
      const real = (v: number): boolean => {
        const x = P[v * 3], z = P[v * 3 + 2];
        return Math.hypot(x - cam.x, z - cam.z) < BARE_M || (inside(x, z) && tiles.some((t) => gapTo(t.box, x, z) === 0));
      };
      const keep: number[] = [];
      for (let k = 0; k < all.length; k += 6) {
        const a = all[k], b = all[k + 2];
        if (alts[a] <= 0 && alts[b] <= 0) continue; // open sea
        if (real(a) && real(b)) continue;
        for (let m = 0; m < 6; m++) keep.push(all[k + m]);
      }
      mesh.geometry.setIndex(keep);
    },
    region: () => region,
    dispose() {
      mesh.geometry.dispose();
      mat.dispose();
    },
  };
}
