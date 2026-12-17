// P10-F7-T2: the far backdrop in the scene: ridges from BACKDROP_SWAP_M on are curtains (`backdrop.ts`), nearer ones the far
// terrain mesh, where there is one (card C14).
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector2, Vector4, type Material, type Object3D, type WebGLProgramParametersWithUniforms } from 'three';
import { BACKDROP_REGIONS, backdropRegionAt, buildBackdropStrip, type BackdropJson } from './backdrop';
import { curvatureDrop } from './far';
import { buildHighHorizon, highPlaceAt, type HighHorizonJson } from './high-horizon';
import type { TileProjector } from './tiles';

/** Card C14 = A: real terrain replaces the silhouette from this distance (m). */
export const BACKDROP_SWAP_M = 30_000;
const MOVE_M = 500; // the silhouettes' heights and region are looked at again after the camera moved this far (their joins every frame)
const KEEP_M = 5_000; // another region must be nearer by this much before it takes over
const MAX_TILES = 16; // a circle of 60 km meets at most 4 x 4 tiles of 26.5 km
// The sheet of land for the air is coarser than the terrain: it comes up from under it before the terrain ends, so that one does not look between the two.
const SHEET_FROM_M = 20_000;
const SHEET_SINK_M = 1500;
/** From above the terrain takes the sheet's colour towards its end, or the line between the two shows: from here (m), up to this share. */
const PALE = { color: new Color().setRGB(0.4, 0.49, 0.52, SRGBColorSpace), from: 10_000, most: 0.85 };
const WALL_DEG = 0.5; // a curtain that looks this much higher along its length than at its ends is a wall, not a ridge
const BARE_M = 2_000; // without terrain a ridge stays a curtain until this close: the car must not drive through one

/**
 * Earth curvature seen from the camera, less its 70 m at the swap: the terrain mesh carries none, and this way the two
 * have the same height where they take over from each other. Leaves a ridge at most 0.13 degrees too high, less farther out.
 */
export const backdropDrop = (d: number): number => Math.max(0, curvatureDrop(d) - curvatureDrop(BACKDROP_SWAP_M));

/** Snow: up to `most` of this colour from 2,000 to 3,000 m above the sea, by the height of the pixel (a curtain has no vertices there). */
const SNOW = { color: new Color().setRGB(0.8, 0.86, 0.93, SRGBColorSpace), from: 2000, full: 3000, most: 0.7 };

/**
 * A tile's border in plan: its corners, x and z (north-west, north-east, south-east, south-west), and how far (m) the
 * middle of its north, east, south and west side lies outside the straight line between them. The sides are not parallel
 * to the axes, and the projection bends the northern and southern ones by up to 15 m.
 */
export interface TileOutline { corners: readonly number[]; bulge: readonly number[] }
const NO_TILE: TileOutline = { corners: [0, 0, 0, 1, 1, 1, 1, 0], bulge: [0, 0, 0, 0] }; // the wrong way round: nothing lies in it
/** `P` = a square grid of points, row by row from the north-west. */
export function tileOutline(P: ArrayLike<number>): TileOutline {
  const n = Math.round(Math.sqrt(P.length / 3)), end = n - 1, mid = end >> 1;
  const at = (row: number, col: number): [number, number] => [P[(row * n + col) * 3], P[(row * n + col) * 3 + 2]];
  const c = [at(0, 0), at(0, end), at(end, end), at(end, 0)], m = [at(0, mid), at(mid, end), at(end, mid), at(mid, 0)];
  const bulge = c.map(([ax, az], k) => {
    const [bx, bz] = c[(k + 1) % 4], [x, z] = m[k];
    return -((bx - ax) * (z - az) - (bz - az) * (x - ax)) / Math.hypot(bx - ax, bz - az);
  });
  return { corners: c.flat(), bulge };
}
/** The same test as in the shader below: each side is the parabola through its corners and its middle. */
export const inOutline = ({ corners: q, bulge }: TileOutline, x: number, z: number): boolean => [0, 2, 4, 6].every((a) => {
  const b = (a + 2) % 8, ex = q[b] - q[a], ez = q[b + 1] - q[a + 1], px = x - q[a], pz = z - q[a + 1], l2 = ex * ex + ez * ez, t = (px * ex + pz * ez) / l2;
  return ex * pz - ez * px >= -bulge[a / 2] * Math.sqrt(l2) * 4 * t * (1 - t);
});

interface Box { minX: number; maxX: number; minZ: number; maxZ: number }
const gapTo = (b: Box, x: number, z: number): number => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));

export interface BackdropLayer {
  readonly group: Group;
  /** The far terrain's tiles; the layer draws what of them lies within BACKDROP_SWAP_M, to the metre and not tile by tile. */
  setTerrain(tiles: readonly Object3D[]): void;
  /** Near terrain of the same place: from above it turns pale with distance like the far terrain, or the line between the two shows. */
  tint(m: Material): void;
  /** Every frame, with where the camera is (not where it is going); `y` = its height above the sea, 0 when not given. */
  update(cam: { x: number; y?: number; z: number }): void;
  region(): string;
  /** On while the player flies: one sheet of land (`high-horizon.ts`) instead of the curtains, which look like boxes from above. */
  fromAbove(on: boolean): void;
  /** The sheet is drawn and the far terrain is there: the two show the sea as well, so the flat water plane is not needed. */
  coversSea(): boolean;
  dispose(): void;
}

export function createBackdropLayer(data: BackdropJson, enu: TileProjector, high?: HighHorizonJson): BackdropLayer {
  const group = new Group();
  // The one switch: terrain is drawn inside this circle, the silhouettes outside it and where no tile lies (a tile is
  // 27 km wide: whole tiles would show a summit 40 km away twice). Both shaders clip by it, pixel by pixel.
  // `quads` = the outlines of the tiles that reach into the circle, three vectors a tile; the rest are empty.
  const clip = { eye: new Vector2(), radius: BACKDROP_SWAP_M, quads: Array.from({ length: MAX_TILES * 3 }, () => new Vector4()) };
  const setQuad = (n: number, { corners, bulge }: TileOutline): void => { [...corners, ...bulge].forEach((v, k) => clip.quads[n * 3 + (k >> 2)].setComponent(k % 4, v)); };
  const ridgeMaterial = (radius: number): MeshBasicMaterial => {
    const mat = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false });
    mat.customProgramCacheKey = () => `ridges from ${radius}`; // the radius is written into the shader
    mat.onBeforeCompile = (s) => {
      s.uniforms.clipEye = { value: clip.eye };
      s.uniforms.clipQuads = { value: clip.quads };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float alt;\nvarying float vAlt;\nvarying vec2 vPlan;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlt = alt;\nvPlan = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vAlt;\nvarying vec2 vPlan;\nuniform vec2 clipEye;\nuniform vec4 clipQuads[${MAX_TILES * 3}];
bool leftOf(vec2 a, vec2 b, float bulge) { vec2 e = b - a, p = vPlan - a; float t = dot(p, e) / dot(e, e); return e.x * p.y - e.y * p.x < -bulge * length(e) * 4.0 * t * (1.0 - t); }`)
        .replace('void main() {', `void main() {
if (distance(vPlan, clipEye) < ${radius}.0) {
  for (int i = 0; i < ${MAX_TILES * 3}; i += 3) {
    vec4 n = clipQuads[i], s = clipQuads[i + 1], h = clipQuads[i + 2]; // north-west and north-east, south-east and south-west; the bulges
    if (!leftOf(n.xy, n.zw, h.x) && !leftOf(n.zw, s.xy, h.y) && !leftOf(s.xy, s.zw, h.z) && !leftOf(s.zw, n.xy, h.w)) discard;
  }
}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(${SNOW.color.toArray().map((v) => v.toFixed(4)).join(', ')}), ${SNOW.most} * smoothstep(${SNOW.from}.0, ${SNOW.full}.0, vAlt));`);
    };
    return mat;
  };
  const mat = ridgeMaterial(clip.radius), sheetMat = ridgeMaterial(SHEET_FROM_M);
  const mesh = new Mesh(new BufferGeometry(), mat);
  mesh.frustumCulled = false; // it goes all the way round
  mesh.userData = { daylight: 'sky', clearOnly: true };
  group.add(mesh);
  // Both are in the scene from the start, so that the light and the weather find them; `layers` says which one is drawn.
  const sheet = new Mesh(new BufferGeometry(), sheetMat);
  sheet.frustumCulled = false;
  sheet.userData = { daylight: 'sky', clearOnly: true };
  sheet.layers.disableAll();
  // The sheet is drawn before everything but the sky, and its depths are forgotten: it only fills in where no terrain is. With
  // its depths kept it covered the valleys of the terrain from 20 to 30 km and left the hilltops as dark pieces.
  sheet.renderOrder = -1;
  sheet.onAfterRender = (renderer) => renderer.clearDepth();
  group.add(sheet);
  // Its depths come back for what is see-through (the mist in the valleys), where no terrain lies: after everything solid, so
  // that terrain in front of it wins. Without them the mist behind a ridge of the sheet was drawn over it.
  const depthMat = ridgeMaterial(clip.radius);
  depthMat.colorWrite = false;
  depthMat.transparent = true;
  const sheetDepth = new Mesh(sheet.geometry, depthMat);
  sheetDepth.frustumCulled = false;
  sheetDepth.userData = { clearOnly: true };
  sheetDepth.layers.disableAll();
  sheetDepth.renderOrder = -1;
  group.add(sheetDepth);
  let above = false;
  let place = ''; // whose sheet it is
  /** The sheet round the launch place nearest to the camera, at its heights as seen from there. */
  const updateSheet = (cam: { x: number; z: number }): void => {
    if (at && Math.hypot(cam.x - at.x, cam.z - at.z) < MOVE_M) return;
    at = { x: cam.x, z: cam.z };
    const near = highPlaceAt(high!, enu, cam.x, cam.z);
    if (near !== place) {
      place = near;
      const s = buildHighHorizon(high!.places[near], enu), c = new Color(), geo = new BufferGeometry();
      for (let k = 0; k < s.colors.length; k += 3) c.setRGB(s.colors[k], s.colors[k + 1], s.colors[k + 2], SRGBColorSpace).toArray(s.colors, k);
      geo.setAttribute('position', new BufferAttribute(s.positions, 3));
      geo.setAttribute('color', new BufferAttribute(s.colors, 3));
      geo.setAttribute('alt', new BufferAttribute(s.alts, 1));
      geo.setIndex(new BufferAttribute(s.indices, 1));
      sheet.geometry.dispose();
      sheet.geometry = sheetDepth.geometry = geo;
    }
    const attr = sheet.geometry.getAttribute('position'), P = attr.array, A = sheet.geometry.getAttribute('alt').array;
    for (let v = 0; v < A.length; v++) {
      const d = Math.hypot(P[v * 3] - cam.x, P[v * 3 + 2] - cam.z);
      P[v * 3 + 1] = A[v] - backdropDrop(d) - SHEET_SINK_M * Math.min(1, Math.max(0, (BACKDROP_SWAP_M - d) / (BACKDROP_SWAP_M - SHEET_FROM_M)));
    }
    attr.needsUpdate = true;
  };
  let tiles: { obj: Object3D; box: Box; quad: TileOutline }[] = [];
  let region = '';
  let all: Uint32Array = new Uint32Array(0); // the region's triangles, two a segment
  let steps: Uint32Array = new Uint32Array(0); // the same segments with jumps in distance not joined
  let jumps: number[] = []; // where the two differ, and whether each is a wall from here
  let walls: boolean[] = [];
  let alts: Float32Array = new Float32Array(0); // of each vertex, above the sea
  let at: { x: number; z: number } | null = null;
  const pale = { value: 0 }; // 1 = seen from above
  const paleWithDistance = (s: WebGLProgramParametersWithUniforms): void => {
    s.uniforms.clipEye = { value: clip.eye };
    s.uniforms.pale = pale;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlan;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlan = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlan;\nuniform vec2 clipEye;\nuniform float pale;')
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${PALE.color.toArray().map((v) => v.toFixed(4)).join(', ')}), pale * ${PALE.most} * smoothstep(${PALE.from}.0, ${clip.radius}.0, distance(vPlan, clipEye)));`);
  };
  const clipTerrain = (m: Material): void => {
    m.userData.clip = clip;
    const own = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      own.call(m, s, r);
      paleWithDistance(s);
      s.fragmentShader = s.fragmentShader.replace('void main() {', `void main() {\nif (distance(vPlan, clipEye) >= ${clip.radius}.0) discard;`);
    };
    m.needsUpdate = true;
  };

  const show = (id: string): void => {
    region = id;
    const s = buildBackdropStrip(data.regions[id], enu, BACKDROP_REGIONS.find((r) => r.id === id)?.alt), c = new Color();
    for (let k = 0; k < s.colors.length; k += 3) c.setRGB(s.colors[k], s.colors[k + 1], s.colors[k + 2], SRGBColorSpace).toArray(s.colors, k);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(s.positions, 3));
    geo.setAttribute('color', new BufferAttribute(s.colors, 3));
    geo.setAttribute('alt', new BufferAttribute(s.alts, 1));
    mesh.geometry.dispose();
    mesh.geometry = geo;
    all = s.indices;
    steps = s.steps;
    jumps = [];
    for (let k = 0; k < all.length; k += 6) if (all[k] !== steps[k] || all[k + 2] !== steps[k + 2]) jumps.push(k);
    walls = jumps.map(() => false);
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
        return { obj, box: { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z }, quad: tileOutline(g.getAttribute('position').array) };
      });
      at = null;
    },
    tint(m) { m.onBeforeCompile = paleWithDistance; },
    update(cam) {
      clip.eye.set(cam.x, cam.z);
      let used = 0;
      for (const { obj, box, quad } of tiles) {
        obj.visible = gapTo(box, cam.x, cam.z) < clip.radius; // (the rest of a tile is clipped)
        if (obj.visible && used < MAX_TILES) setQuad(used++, quad);
      }
      for (; used < MAX_TILES; used++) setQuad(used, NO_TILE);
      if (above) return updateSheet(cam);
      const look = !at || Math.hypot(cam.x - at.x, cam.z - at.z) >= MOVE_M;
      if (look) {
        at = { x: cam.x, z: cam.z };
        const near = backdropRegionAt(data, enu, cam.x, cam.z);
        if (near !== region) {
          const dist = (id: string): number => { const r = data.regions[id], c = enu.toLocal({ lat: r.lat, lon: r.lon }); return Math.hypot(c.x - cam.x, c.z - cam.z); };
          if (!region || dist(near) < dist(region) - KEEP_M) show(near);
        }
        const attr = mesh.geometry.getAttribute('position'), P = attr.array;
        for (let v = 0; v < alts.length; v++) P[v * 3 + 1] = alts[v] - backdropDrop(Math.hypot(P[v * 3] - cam.x, P[v * 3 + 2] - cam.z));
        attr.needsUpdate = true;
      }
      const P = mesh.geometry.getAttribute('position').array, eyeY = cam.y ?? 0;
      /** Whether the curtain from a to b looks higher somewhere along its length than at its ends. */
      const wall = (a: number, b: number): boolean => {
        const ax = P[a * 3] - cam.x, az = P[a * 3 + 2] - cam.z, dx = P[b * 3] - P[a * 3], dz = P[b * 3 + 2] - P[a * 3 + 2];
        // the heights as seen from here; those drawn are as seen from the last look
        const up = (v: number): number => alts[v] - backdropDrop(Math.hypot(P[v * 3] - cam.x, P[v * 3 + 2] - cam.z));
        const h = up(a) - eyeY, dh = up(b) - up(a), A = ax * ax + az * az, B = ax * dx + az * dz, C = dx * dx + dz * dz;
        const look = (t: number): number => Math.atan2(h + t * dh, Math.hypot(ax + t * dx, az + t * dz)) * (180 / Math.PI);
        const t = (dh * A - h * B) / (h * C - dh * B); // where height over distance is greatest
        return t > 0 && t < 1 && look(t) > Math.max(look(0), look(1)) + WALL_DEG;
      };
      // the joins every frame, so that they depend on where the camera is and not on where the last look was
      let turned = false;
      jumps.forEach((k, j) => {
        const w = wall(all[k], all[k + 2]);
        if (w !== walls[j]) { walls[j] = w; turned = true; }
      });
      if (!look && !turned) return;
      const { x, z } = at!; // what follows holds for 500 m round the last look
      const dist = (v: number): number => Math.hypot(P[v * 3] - x, P[v * 3 + 2] - z);
      /** How near the curtain between two of its vertices comes to the camera. */
      const passes = (a: number, b: number): number => {
        const ax = P[a * 3] - x, az = P[a * 3 + 2] - z, dx = P[b * 3] - P[a * 3], dz = P[b * 3 + 2] - P[a * 3 + 2];
        const t = Math.min(1, Math.max(0, -(ax * dx + az * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(ax + t * dx, az + t * dz);
      };
      const keep: number[] = [];
      let j = 0;
      for (let k = 0; k < all.length; k += 6) {
        const from = jumps[j] === k && walls[j++] ? steps : all;
        const a = from[k], b = from[k + 2];
        if (alts[a] <= 0 && alts[b] <= 0) continue; // open sea
        const da = dist(a), db = dist(b);
        if (passes(a, b) < BARE_M) continue;
        // wholly clipped (both ends in one tile) until the next look: not worth drawing
        if (da < clip.radius - MOVE_M && db < clip.radius - MOVE_M && tiles.some((t) => [a, b].every((v) => inOutline(t.quad, P[v * 3], P[v * 3 + 2])))) continue;
        for (let m = 0; m < 6; m++) keep.push(from[k + m]);
      }
      mesh.geometry.setIndex(keep);
    },
    region: () => region,
    fromAbove(on) {
      if (!high || on === above) return;
      above = on;
      pale.value = on ? 1 : 0;
      at = null;
      mesh.layers.disableAll();
      sheet.layers.disableAll();
      sheetDepth.layers.disableAll();
      (on ? sheet : mesh).layers.enable(0);
      if (on) sheetDepth.layers.enable(0);
    },
    coversSea: () => above && tiles.length > 0,
    dispose() {
      mesh.geometry.dispose();
      sheet.geometry.dispose();
      mat.dispose();
      sheetMat.dispose();
      depthMat.dispose();
    },
  };
}
