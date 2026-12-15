// Tasks P10-F3-T2: street lights along town streets. Placed from the road graph (there is no lamp data), only drawn at night.
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  CircleGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  Vector3,
} from 'three';
import type { Vec3 } from '../sim';
import type { RoadEdge, RoadGraph } from '../world';

export interface StreetLamp {
  /** Foot of the post, beside the road. */
  foot: Vec3;
  /** Point on the road under the head. */
  under: Vec3;
  /** Unit direction along the road in space (with its slope). */
  along: Vec3;
}

export interface LampFinder {
  /** The lamps within `radius` m of `p`, nearest first, at most `max`. */
  near(p: Vec3, radius: number, max: number): StreetLamp[];
}

const SPACING = 36; // m between two lamps; they change sides
const BESIDE = 0.7; // m from the road edge to the post
const REACH = 2; // m from the post to the head, over the road
const CELL = 200;
const TOWN_CELL = 400;
const BLOCK = 2000; // a multiple of CELL and TOWN_CELL
const TOWN_STREET_M = 1000; // m of street in a TOWN_CELL square that make it a town; a lone country road has at most about 600
const FREEWAYS = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link']);

const cellKey = (x: number, z: number, size: number): string => `${Math.floor(x / size)},${Math.floor(z / size)}`;

/**
 * Finds lamp places on town streets; `onRoad` says whether a point lies on a road surface (no post stands there).
 * Everything is made when it is first needed: one box test per edge on the first call, then 2 km and 200 m squares
 * around the player (a whole-network index took 0.5 s for 25,000 edges, a visible stop at dusk).
 */
export function createLampFinder(graph: RoadGraph, onRoad: (p: Vec3) => boolean): LampFinder {
  let blocks: Map<string, RoadEdge[]> | null = null; // streets whose box touches a BLOCK square
  const indexed = new Set<string>();
  const edgesIn = new Map<string, Set<RoadEdge>>(); // streets per CELL square
  const street = new Map<string, number>(); // street length per TOWN_CELL square
  const lampsIn = new Map<string, StreetLamp[]>();

  const buildBlocks = (): Map<string, RoadEdge[]> => {
    const out = new Map<string, RoadEdge[]>();
    for (const e of graph.edges) {
      if (FREEWAYS.has(e.highway) || e.tunnel || e.covered || e.bridge) continue;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const p of e.points) {
        x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
        z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z);
      }
      for (let cx = Math.floor(x0 / BLOCK); cx <= Math.floor(x1 / BLOCK); cx++) {
        for (let cz = Math.floor(z0 / BLOCK); cz <= Math.floor(z1 / BLOCK); cz++) {
          const list = out.get(`${cx},${cz}`);
          if (list) list.push(e); else out.set(`${cx},${cz}`, [e]);
        }
      }
    }
    return out;
  };

  /** Files the streets of one BLOCK square into `edgesIn` and `street`. */
  const indexBlock = (block: string): void => {
    if (indexed.has(block)) return;
    indexed.add(block);
    blocks ??= buildBlocks();
    for (const e of blocks.get(block) ?? []) {
      for (let i = 1; i < e.points.length; i++) {
        const a = e.points[i - 1], b = e.points[i];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const n = Math.max(1, Math.ceil(len / (CELL / 4)));
        for (let k = 0; k < n; k++) { // the middle of pieces of at most 50 m
          const t = (k + 0.5) / n;
          const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
          if (cellKey(x, z, BLOCK) !== block) continue;
          const key = cellKey(x, z, CELL);
          const set = edgesIn.get(key);
          if (set) set.add(e); else edgesIn.set(key, new Set([e]));
          const town = cellKey(x, z, TOWN_CELL);
          street.set(town, (street.get(town) ?? 0) + len / n);
        }
      }
    }
  };

  const lampsOf = (cx: number, cz: number): StreetLamp[] => {
    const key = `${cx},${cz}`;
    const known = lampsIn.get(key);
    if (known) return known;
    indexBlock(cellKey((cx + 0.5) * CELL, (cz + 0.5) * CELL, BLOCK));
    const out: StreetLamp[] = [];
    for (const e of edgesIn.get(key) ?? []) {
      let s = 0; // arc length at the start of the segment
      let next = SPACING / 2;
      let count = 0;
      for (let i = 1; i < e.points.length; i++) {
        const a = e.points[i - 1], b = e.points[i];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        for (; next <= s + len && len > 0; next += SPACING) {
          const side = count++ % 2 ? -1 : 1;
          const t = (next - s) / len;
          const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
          if (cellKey(x, z, CELL) !== key || (street.get(cellKey(x, z, TOWN_CELL)) ?? 0) < TOWN_STREET_M) continue;
          const rx = (-(b.z - a.z) / len) * side, rz = ((b.x - a.x) / len) * side;
          const d = e.width / 2 + BESIDE;
          const foot = { x: x + rx * d, y, z: z + rz * d };
          if (onRoad(foot)) continue;
          const dy = b.y - a.y;
          const l3 = Math.hypot(len, dy);
          out.push({ foot, under: { x: foot.x - rx * REACH, y, z: foot.z - rz * REACH }, along: { x: (b.x - a.x) / l3, y: dy / l3, z: (b.z - a.z) / l3 } });
        }
        s += len;
      }
    }
    lampsIn.set(key, out);
    return out;
  };

  return {
    near(p, radius, max) {
      const found: { lamp: StreetLamp; d2: number }[] = [];
      for (let cx = Math.floor((p.x - radius) / CELL); cx <= Math.floor((p.x + radius) / CELL); cx++) {
        for (let cz = Math.floor((p.z - radius) / CELL); cz <= Math.floor((p.z + radius) / CELL); cz++) {
          for (const lamp of lampsOf(cx, cz)) {
            const d2 = (lamp.foot.x - p.x) ** 2 + (lamp.foot.z - p.z) ** 2;
            if (d2 <= radius * radius) found.push({ lamp, d2 });
          }
        }
      }
      return found.sort((a, b) => a.d2 - b.d2).slice(0, max).map((f) => f.lamp);
    },
  };
}

export interface StreetLampLayer {
  readonly group: Group;
  /** Moves the lamps around `focus`; does nothing while the group is hidden (by day). */
  update(focus: Vec3): void;
  dispose(): void;
}

const MAX_LAMPS = 90;
const RADIUS = 260; // m
const POST_H = 7;
const POOL_R = 11; // m, radius of the light on the road

/** Draws the nearest lamps in 4 draw calls: post, arm, glowing head, and an additive patch of light on the road (no real lights). */
export function createStreetLampLayer(finder: LampFinder): StreetLampLayer {
  const group = new Group();
  group.name = 'street-lamps';
  group.userData = { shownWith: 'streetLights' };

  const poolGeo = new CircleGeometry(POOL_R, 20);
  poolGeo.rotateX(-Math.PI / 2);
  const glow = new Float32Array(poolGeo.getAttribute('position').count * 3); // black rim, warm centre (vertex 0)
  glow.set([0.36, 0.25, 0.12]);
  poolGeo.setAttribute('color', new BufferAttribute(glow, 3));

  const metal = new MeshLambertMaterial({ color: 0x4a5056 });
  const parts = {
    post: new InstancedMesh(new BoxGeometry(0.14, POST_H, 0.14), metal, MAX_LAMPS),
    arm: new InstancedMesh(new BoxGeometry(REACH, 0.1, 0.1), metal, MAX_LAMPS),
    head: new InstancedMesh(new BoxGeometry(0.7, 0.14, 0.3), new MeshBasicMaterial({ color: 0xffdfa8 }), MAX_LAMPS),
    pool: new InstancedMesh(
      poolGeo,
      // no fog: additive blending would add the fog's own colour and make the patch glow
      new MeshBasicMaterial({ vertexColors: true, blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
      MAX_LAMPS,
    ),
  };
  for (const [name, m] of Object.entries(parts)) {
    m.name = name;
    m.count = 0;
    m.frustumCulled = false;
    group.add(m);
  }

  const o = new Object3D();
  const frame = new Matrix4();
  const across = new Vector3(), up = new Vector3(), back = new Vector3();
  return {
    group,
    update(focus) {
      if (!group.visible) return;
      const lamps = finder.near(focus, RADIUS, MAX_LAMPS);
      // instances are placed relative to the group: far from the map origin 32-bit matrices lose centimetres
      group.position.set(focus.x, focus.y, focus.z);
      lamps.forEach(({ foot, under, along: dir }, i) => {
        const f = { x: foot.x - focus.x, y: foot.y - focus.y, z: foot.z - focus.z };
        const u = { x: under.x - focus.x, z: under.z - focus.z };
        o.rotation.set(0, Math.atan2(-(u.z - f.z), u.x - f.x), 0); // local +x = toward the road
        o.position.set(f.x, f.y + POST_H / 2, f.z);
        o.updateMatrix();
        parts.post.setMatrixAt(i, o.matrix);
        o.position.set((f.x + u.x) / 2, f.y + POST_H, (f.z + u.z) / 2);
        o.updateMatrix();
        parts.arm.setMatrixAt(i, o.matrix);
        o.position.set(u.x, f.y + POST_H - 0.1, u.z);
        o.updateMatrix();
        parts.head.setMatrixAt(i, o.matrix);
        // the patch lies on the slope of the road
        back.set(-dir.x, -dir.y, -dir.z);
        across.set(-dir.z, 0, dir.x).normalize();
        up.crossVectors(back, across).normalize();
        frame.makeBasis(across, up, back).setPosition(u.x, f.y + 0.06, u.z);
        parts.pool.setMatrixAt(i, frame);
      });
      for (const m of Object.values(parts)) {
        m.count = lamps.length;
        m.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      for (const m of Object.values(parts)) {
        m.geometry.dispose();
        (m.material as MeshBasicMaterial).dispose();
        m.dispose();
      }
    },
  };
}
