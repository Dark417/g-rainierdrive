// Reusable low-poly compound-model builder from primitive shapes (Tasks P2-11).
// Pure bounds math (`partsBounds`) works in Node; `buildCompoundModel` / `buildLandmarksGroup` build Three.js meshes.
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  TorusGeometry,
} from 'three';
import type { Vec3 } from '../sim';

export interface PartBase {
  pos: [number, number, number];
  rot?: [number, number, number];
  color: number;
}

export interface BoxPart extends PartBase {
  kind: 'box';
  size: [number, number, number];
  /** Words painted on the +z face (canvas, only where a document exists); the box keeps its own mesh (P14-F1). */
  text?: { lines: string[]; color: number };
}

export interface CylinderPart extends PartBase {
  kind: 'cylinder';
  rTop: number;
  rBottom: number;
  height: number;
  segments?: number;
}

export interface ConePart extends PartBase {
  kind: 'cone';
  radius: number;
  height: number;
  segments?: number;
}

export interface TorusPart extends PartBase {
  kind: 'torus';
  radius: number;
  tube: number;
  radialSegments?: number;
  tubularSegments?: number;
}

export type PartSpec = BoxPart | CylinderPart | ConePart | TorusPart;

export interface CompoundModelSpec {
  id: string;
  name: string;
  /** World-space base position in local metres (x east, y base elevation, z south). */
  position: Vec3;
  /** Optional yaw rotation around +y (radians). */
  rotationY?: number;
  /** Horizontal exclusion radius (m) for suppressing overlapping OSM buildings and checking corridor clearance. */
  excludeRadius: number;
  parts: PartSpec[];
  /** Parts of one colour become one mesh (one draw call per colour); for models of many parts (P13-F5). */
  mergeByColor?: boolean;
  /** Parts that glow at night (lit windows, light rings; P14-F5-T9): not in the model, drawn by `buildLandmarkLights`. */
  lights?: PartSpec[];
  /** How many windows the model has; `lights` holds the lit ones. */
  windows?: number;
}

export interface ModelBounds {
  min: Vec3;
  max: Vec3;
  height: number;
  radius: number;
}

/** Local half-extents of a primitive before rotation. */
function partHalfExtents(p: PartSpec): [number, number, number] {
  switch (p.kind) {
    case 'box':
      return [p.size[0] / 2, p.size[1] / 2, p.size[2] / 2];
    case 'cylinder': {
      const r = Math.max(p.rTop, p.rBottom);
      return [r, p.height / 2, r];
    }
    case 'cone':
      return [p.radius, p.height / 2, p.radius];
    case 'torus':
      return [p.radius + p.tube, p.radius + p.tube, p.tube];
  }
}

/** Rotates vector (x, y, z) by Euler XYZ angles (Rx * Ry * Rz * v, matching Three.js default 'XYZ' order). */
function rotateXYZ(x: number, y: number, z: number, rx: number, ry: number, rz: number): [number, number, number] {
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const x1 = x * cz - y * sz;
  const y1 = x * sz + y * cz;

  const cy = Math.cos(ry), sy = Math.sin(ry);
  const x2 = x1 * cy + z * sy;
  const z2 = -x1 * sy + z * cy;

  const cx = Math.cos(rx), sx = Math.sin(rx);
  return [x2, y1 * cx - z2 * sx, y1 * sx + z2 * cx];
}

/** Computes the local axis-aligned bounding box and horizontal radius of a list of primitive parts (pure, Node-safe). */
export function partsBounds(parts: readonly PartSpec[]): ModelBounds {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  let radius = 0;

  for (const p of parts) {
    const [hx, hy, hz] = partHalfExtents(p);
    const [rx, ry, rz] = p.rot ?? [0, 0, 0];
    const [px, py, pz] = p.pos;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const [dx, dy, dz] = rotateXYZ(sx * hx, sy * hy, sz * hz, rx, ry, rz);
          const x = px + dx, y = py + dy, z = pz + dz;
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (z < minZ) minZ = z;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
          if (z > maxZ) maxZ = z;
          const r = Math.hypot(x, z);
          if (r > radius) radius = r;
        }
      }
    }
  }

  if (!Number.isFinite(minX)) {
    return { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 }, height: 0, radius: 0 };
  }
  return {
    min: { x: minX, y: minY, z: minZ },
    max: { x: maxX, y: maxY, z: maxZ },
    height: maxY - minY,
    radius,
  };
}

function makePartGeometry(p: PartSpec): BufferGeometry {
  switch (p.kind) {
    case 'box':
      return new BoxGeometry(p.size[0], p.size[1], p.size[2]);
    case 'cylinder':
      return new CylinderGeometry(p.rTop, p.rBottom, p.height, p.segments ?? 16);
    case 'cone':
      return new ConeGeometry(p.radius, p.height, p.segments ?? 16);
    case 'torus':
      return new TorusGeometry(p.radius, p.tube, p.radialSegments ?? 10, p.tubularSegments ?? 36);
  }
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** Canvas texture of `text` on a board of `color`, in the box's +z face proportions; null without a document (Node). */
function textTexture(p: BoxPart): CanvasTexture | null {
  if (!p.text || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.max(64, Math.round((1024 * p.size[1]) / p.size[0]));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = hex(p.color);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = hex(p.text.color);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const n = p.text.lines.length, row = canvas.height / n;
  p.text.lines.forEach((line, i) => {
    let px = Math.floor(row * 0.72);
    ctx.font = `bold ${px}px sans-serif`;
    while (px > 12 && ctx.measureText(line).width > canvas.width * 0.92) ctx.font = `bold ${(px -= 4)}px sans-serif`;
    ctx.fillText(line, canvas.width / 2, row * (i + 0.5));
  });
  return new CanvasTexture(canvas);
}

/** One indexed geometry from several (position, normal, uv), already placed. */
function mergeIndexed(list: BufferGeometry[]): BufferGeometry {
  let verts = 0, ids = 0;
  for (const g of list) { verts += g.getAttribute('position').count; ids += g.index ? g.index.count : g.getAttribute('position').count; }
  const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), uv = new Float32Array(verts * 2);
  const idx = new Uint32Array(ids);
  let v = 0, k = 0;
  for (const g of list) {
    const P = g.getAttribute('position'), N = g.getAttribute('normal'), U = g.getAttribute('uv');
    pos.set(P.array as Float32Array, v * 3);
    nor.set(N.array as Float32Array, v * 3);
    if (U) uv.set(U.array as Float32Array, v * 2);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[k++] = g.index.getX(i) + v;
    else for (let i = 0; i < P.count; i++) idx[k++] = i + v;
    v += P.count;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3));
  out.setAttribute('normal', new BufferAttribute(nor, 3));
  out.setAttribute('uv', new BufferAttribute(uv, 2));
  out.setIndex(new BufferAttribute(idx, 1));
  return out;
}

/** Builds a Three.js Group for a single compound model spec. */
export function buildCompoundModel(spec: CompoundModelSpec): { group: Group; dispose(): void } {
  const group = new Group();
  group.name = spec.id;
  group.position.set(spec.position.x, spec.position.y, spec.position.z);
  if (spec.rotationY) group.rotation.y = spec.rotationY;

  const geos: BufferGeometry[] = [];
  const mats = new Map<number, MeshLambertMaterial>();
  const getMat = (color: number): MeshLambertMaterial => {
    let m = mats.get(color);
    if (!m) {
      m = new MeshLambertMaterial({ color });
      mats.set(color, m);
    }
    return m;
  };

  if (spec.mergeByColor) {
    const byColor = new Map<number, BufferGeometry[]>();
    const place = new Object3D();
    for (const p of spec.parts) {
      if (p.kind === 'box' && p.text) continue; // own mesh below
      const geo = makePartGeometry(p);
      place.position.set(p.pos[0], p.pos[1], p.pos[2]);
      place.rotation.set(p.rot?.[0] ?? 0, p.rot?.[1] ?? 0, p.rot?.[2] ?? 0);
      place.updateMatrix();
      geo.applyMatrix4(place.matrix);
      const list = byColor.get(p.color) ?? [];
      list.push(geo);
      byColor.set(p.color, list);
    }
    for (const [color, list] of byColor) {
      const geo = mergeIndexed(list);
      for (const g of list) g.dispose();
      geos.push(geo);
      group.add(new Mesh(geo, getMat(color)));
    }
  }

  const extra: { dispose(): void }[] = [];
  for (const p of spec.parts) {
    if (spec.mergeByColor && !(p.kind === 'box' && p.text)) continue;
    const geo = makePartGeometry(p);
    geos.push(geo);
    const tex = p.kind === 'box' ? textTexture(p) : null;
    let mat: MeshLambertMaterial | MeshLambertMaterial[] = getMat(p.color);
    if (tex) {
      const face = new MeshLambertMaterial({ map: tex });
      extra.push(tex, face);
      mat = [mat, mat, mat, mat, face, mat]; // BoxGeometry groups: +x, -x, +y, -y, +z, -z
    }
    const mesh = new Mesh(geo, mat);
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    if (p.rot) mesh.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
    group.add(mesh);
  }

  return {
    group,
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats.values()) m.dispose();
      for (const x of extra) x.dispose();
    },
  };
}

/**
 * The `lights` of the models, as one group that the view shows with the street lights (`userData.shownWith`): per
 * model a group at the model's place, one unlit mesh per colour (P14-F5-T9).
 */
export function buildLandmarkLights(specs: readonly CompoundModelSpec[]): { group: Group; dispose(): void } {
  const group = new Group();
  group.name = 'landmark-lights';
  group.userData = { shownWith: 'streetLights' };
  const used: { dispose(): void }[] = [];
  const mats = new Map<number, MeshBasicMaterial>();
  const place = new Object3D();
  for (const spec of specs) {
    if (!spec.lights || spec.lights.length === 0) continue;
    const g = new Group();
    g.name = spec.id;
    g.position.set(spec.position.x, spec.position.y, spec.position.z);
    if (spec.rotationY) g.rotation.y = spec.rotationY;
    const byColor = new Map<number, BufferGeometry[]>();
    for (const p of spec.lights) {
      const geo = makePartGeometry(p);
      place.position.set(p.pos[0], p.pos[1], p.pos[2]);
      place.rotation.set(p.rot?.[0] ?? 0, p.rot?.[1] ?? 0, p.rot?.[2] ?? 0);
      place.updateMatrix();
      geo.applyMatrix4(place.matrix);
      const list = byColor.get(p.color) ?? [];
      list.push(geo);
      byColor.set(p.color, list);
    }
    for (const [color, list] of byColor) {
      const geo = mergeIndexed(list);
      for (const x of list) x.dispose();
      let mat = mats.get(color);
      if (!mat) mats.set(color, (mat = new MeshBasicMaterial({ color })));
      used.push(geo);
      g.add(new Mesh(geo, mat));
    }
    group.add(g);
  }
  return {
    group,
    dispose() {
      for (const x of used) x.dispose();
      for (const m of mats.values()) m.dispose();
    },
  };
}

/** Builds a single Three.js Group holding all provided landmark models. */
export function buildLandmarksGroup(specs: readonly CompoundModelSpec[]): { group: Group; dispose(): void } {
  const group = new Group();
  group.name = 'landmarks';
  const built = specs.map((s) => buildCompoundModel(s));
  for (const b of built) group.add(b.group);
  return {
    group,
    dispose() {
      for (const b of built) b.dispose();
    },
  };
}
