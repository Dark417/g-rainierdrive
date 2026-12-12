// Reusable low-poly compound-model builder from primitive shapes (Tasks P2-11).
// Pure bounds math (`partsBounds`) works in Node; `buildCompoundModel` / `buildLandmarksGroup` build Three.js meshes.
import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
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

  for (const p of spec.parts) {
    const geo = makePartGeometry(p);
    geos.push(geo);
    const mesh = new Mesh(geo, getMat(p.color));
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    if (p.rot) mesh.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
    group.add(mesh);
  }

  return {
    group,
    dispose() {
      for (const g of geos) g.dispose();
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
