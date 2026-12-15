// Tasks P4-3: Urban sidewalk pedestrians walking along city streets only (strictly zero on highways, F8.3, F8.4).
import { createRngWithState } from '../core';
import type { Vec3 } from '../sim';
import { checkPedestrianSnapshot } from './snapshot-check';
import type { RoadEdge, RoadGraph } from '../world';

export interface Pedestrian {
  id: number;
  edgeId: number;
  position: Vec3;
  heading: number;
  speed: number;
  color: number;
  /** Metres it has stepped away from the road for the player's car (P10-F6-T4); absent = on its line. */
  aside?: number;
}

export interface PedestrianOptions {
  seed?: number;
  maxPedestrians?: number;
  spawnRadiusM?: number;
  despawnRadiusM?: number;
}

/** Everything the pedestrian simulation needs to continue exactly from a moment (F9 replay with traffic); JSON-safe. */
export interface PedestrianTrafficSnapshot {
  rng: number;
  nextId: number;
  spawnCooldown: number;
  peds: (Pedestrian & { geomIdx: number; s: number; dir: 1 | -1; side: 1 | -1 })[];
}

export interface PedestrianTrafficHandle {
  /** `car` = the player's heading and speed: with it, pedestrians step aside for the car (card C15). */
  step(dt: number, playerPos: Vec3, car?: { heading: number; speed: number }): void;
  pedestrians(): readonly Pedestrian[];
  reset(): void;
  /** A deep copy of the current state. */
  snapshot?(): PedestrianTrafficSnapshot;
  /** Continues from a snapshot (the snapshot is copied, never shared). */
  restore?(s: PedestrianTrafficSnapshot): void;
  /** The first problem that would stop `restore(s)` or the simulation after it, or null when `s` is complete. */
  check?(s: unknown): string | null;
}

const HIGHWAY_TYPES = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link']);
const PED_COLORS = [0x2b4c7e, 0x2f6f6d, 0x7c2d3b, 0x4b6344, 0xb88435, 0x3a3f47, 0x6b4c7a, 0x456990];
const GRID_CELL = 120;
const SIDEWALK_OUT = 1.05; // m outside road edge line
const FREEWAY_CLEAR = 0.5; // m a pedestrian keeps from the edge of a freeway or ramp surface
const SAME_LEVEL_Y = 3; // m; a freeway further above or below is another level (overpass, tunnel)

// Stepping aside (P10-F6-T4): off the sidewalk on the far side from the road, behind the wall, where no car can come.
const ASIDE_M = 2.15; // SIDEWALK_OUT + this = 3.2 m from the road edge; a car on a 2.8 m sidewalk reaches 2.8 m
const ASIDE_RATE = 5; // m/s, a jump
const BACK_RATE = 1.5; // m/s
const ASIDE_LOOK_S = 1.2; // s of the car's way ahead that a pedestrian watches
const ASIDE_CLEAR = 1.7; // m from the car's centre line: half a car, a person, and half a metre
const ASIDE_LOOK_M = 0.25; // m between two looks along the way out
const CAR_HALF_LEN = 2.3;

interface PedEdgeGeom {
  edge: RoadEdge;
  cum: Float32Array;
  totalLen: number;
  midX: number;
  midZ: number;
}

interface InternalPed extends Pedestrian {
  geomIdx: number;
  s: number;
  dir: 1 | -1;
  side: 1 | -1;
}

function buildPedEdge(edge: RoadEdge): PedEdgeGeom {
  const pts = edge.points;
  const cum = new Float32Array(pts.length);
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    cum[i] = total;
  }
  const mid = pts[Math.floor(pts.length / 2)] ?? { x: 0, y: 0, z: 0 };
  return { edge, cum, totalLen: total, midX: mid.x, midZ: mid.z };
}

function sampleSidewalk(g: PedEdgeGeom, s: number, dir: 1 | -1, side: 1 | -1): { position: Vec3; heading: number } {
  const pts = g.edge.points;
  const n = pts.length;
  const clamped = Math.max(0, Math.min(g.totalLen, s));
  let lo = 0;
  let hi = n - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (g.cum[mid] <= clamped) lo = mid;
    else hi = mid - 1;
  }
  const segLen = g.cum[lo + 1] - g.cum[lo];
  const u = segLen > 1e-6 ? (clamped - g.cum[lo]) / segLen : 0;
  const a = pts[lo], b = pts[lo + 1];
  const cx = a.x + (b.x - a.x) * u;
  const cy = a.y + (b.y - a.y) * u;
  const cz = a.z + (b.z - a.z) * u;

  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const hLen = Math.hypot(dx, dz);
  const ux = hLen > 1e-6 ? dx / hLen : 0;
  const uz = hLen > 1e-6 ? dz / hLen : -1;
  const rx = -uz;
  const rz = ux;
  const offset = side * (g.edge.width / 2 + SIDEWALK_OUT);

  return {
    position: { x: cx + rx * offset, y: cy, z: cz + rz * offset },
    heading: Math.atan2(ux * dir, -(uz * dir)),
  };
}

/** Creates urban-only sidewalk pedestrian traffic (strictly 0 on motorways/trunks/ramps/bridges/tunnels). */
export function createPedestrianTraffic(graph: RoadGraph, opts: PedestrianOptions = {}): PedestrianTrafficHandle {
  const rngState = createRngWithState((opts.seed ?? 20261212) ^ 0x51a3c7);
  const rng = rngState.next;
  const maxPeds = opts.maxPedestrians ?? 44;
  const spawnRadius = opts.spawnRadiusM ?? 220;
  const despawnRadius = opts.despawnRadiusM ?? 260;

  const urbanEdges: PedEdgeGeom[] = [];
  const grid = new Map<string, number[]>();
  // Freeway and ramp centre-line segments by grid cell: a sidewalk beside a ramp can run into its surface (Fix #12, F8.3).
  const hwSegs: { a: Vec3; b: Vec3; r: number }[] = [];
  const hwGrid = new Map<string, number[]>();
  for (const e of graph.edges) {
    if (HIGHWAY_TYPES.has(e.highway)) {
      const r = e.width / 2 + FREEWAY_CLEAR;
      for (let i = 1; i < e.points.length; i++) {
        const a = e.points[i - 1], b = e.points[i];
        const x0 = Math.floor((Math.min(a.x, b.x) - r) / GRID_CELL), x1 = Math.floor((Math.max(a.x, b.x) + r) / GRID_CELL);
        const z0 = Math.floor((Math.min(a.z, b.z) - r) / GRID_CELL), z1 = Math.floor((Math.max(a.z, b.z) + r) / GRID_CELL);
        for (let cx = x0; cx <= x1; cx++) {
          for (let cz = z0; cz <= z1; cz++) {
            const cell = hwGrid.get(`${cx},${cz}`);
            if (cell) cell.push(hwSegs.length); else hwGrid.set(`${cx},${cz}`, [hwSegs.length]);
          }
        }
        hwSegs.push({ a, b, r });
      }
    }
    if (HIGHWAY_TYPES.has(e.highway) || e.bridge || e.tunnel || e.length < 12 || e.points.length < 2) continue;
    const g = buildPedEdge(e);
    if (g.totalLen < 12) continue;
    const idx = urbanEdges.length;
    urbanEdges.push(g);
    const key = `${Math.floor(g.midX / GRID_CELL)},${Math.floor(g.midZ / GRID_CELL)}`;
    const list = grid.get(key);
    if (list) list.push(idx); else grid.set(key, [idx]);
  }

  const onFreeway = (p: Vec3): boolean => {
    const cell = hwGrid.get(`${Math.floor(p.x / GRID_CELL)},${Math.floor(p.z / GRID_CELL)}`);
    if (!cell) return false;
    for (const i of cell) {
      const { a, b, r } = hwSegs[i];
      const dx = b.x - a.x, dz = b.z - a.z;
      const len2 = dx * dx + dz * dz;
      const t = len2 > 1e-9 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2)) : 0;
      if (Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) < r && Math.abs(p.y - (a.y + (b.y - a.y) * t)) < SAME_LEVEL_Y) return true;
    }
    return false;
  };

  let nextId = 1;
  const list: InternalPed[] = [];
  let spawnCooldown = 0;

  const trySpawn = (playerPos: Vec3): boolean => {
    const cx = Math.floor(playerPos.x / GRID_CELL);
    const cz = Math.floor(playerPos.z / GRID_CELL);
    const rCells = Math.ceil(spawnRadius / GRID_CELL);
    const candidates: number[] = [];
    for (let dx = -rCells; dx <= rCells; dx++) {
      for (let dz = -rCells; dz <= rCells; dz++) {
        const cell = grid.get(`${cx + dx},${cz + dz}`);
        if (cell) {
          for (let i = 0; i < cell.length; i++) candidates.push(cell[i]);
        }
      }
    }
    if (candidates.length === 0) return false;

    for (let attempt = 0; attempt < 12; attempt++) {
      const geomIdx = candidates[Math.floor(rng() * candidates.length)];
      const g = urbanEdges[geomIdx];
      const s = 2 + rng() * Math.max(1, g.totalLen - 4);
      const dir: 1 | -1 = rng() < 0.5 ? 1 : -1;
      const side: 1 | -1 = rng() < 0.5 ? 1 : -1;
      const sample = sampleSidewalk(g, s, dir, side);
      const dist = Math.hypot(sample.position.x - playerPos.x, sample.position.z - playerPos.z);
      if (dist > spawnRadius || dist < 12) continue;
      if (onFreeway(sample.position)) continue;

      list.push({
        id: nextId++,
        edgeId: g.edge.id,
        geomIdx,
        s,
        dir,
        side,
        position: sample.position,
        heading: sample.heading,
        speed: 1.2 + rng() * 0.45,
        color: PED_COLORS[Math.floor(rng() * PED_COLORS.length)],
      });
      return true;
    }
    return false;
  };

  const despawn2 = despawnRadius * despawnRadius;

  return {
    step(dt, playerPos, car) {
      const fx = car ? Math.sin(car.heading) : 0, fz = car ? -Math.cos(car.heading) : 0;
      const ahead = CAR_HALF_LEN + Math.max(0, car?.speed ?? 0) * ASIDE_LOOK_S, behind = CAR_HALF_LEN + Math.max(0, -(car?.speed ?? 0)) * ASIDE_LOOK_S;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        const dx = p.position.x - playerPos.x, dz = p.position.z - playerPos.z;
        if (dx * dx + dz * dz > despawn2) list.splice(i, 1);
      }

      spawnCooldown -= dt;
      if (list.length < maxPeds && spawnCooldown <= 0) {
        const batch = list.length < 12 ? 5 : 2;
        for (let k = 0; k < batch && list.length < maxPeds; k++) {
          if (!trySpawn(playerPos)) break;
        }
        spawnCooldown = list.length < 12 ? 0.05 : 0.25;
      }

      for (const p of list) {
        const g = urbanEdges[p.geomIdx];
        const sPrev = p.s;
        p.s += p.dir * p.speed * dt;
        if (p.s >= g.totalLen - 1) {
          p.s = g.totalLen - 1;
          p.dir = -1;
        } else if (p.s <= 1) {
          p.s = 1;
          p.dir = 1;
        }
        let sample = sampleSidewalk(g, p.s, p.dir, p.side);
        if (onFreeway(sample.position)) {
          // The sidewalk ahead lies on a freeway or ramp surface: stay put and walk back.
          p.s = sPrev;
          p.dir = p.dir === 1 ? -1 : 1;
          sample = sampleSidewalk(g, p.s, p.dir, p.side);
        }
        // unit vector away from the road
        const ox = Math.cos(sample.heading) * p.dir * p.side, oz = Math.sin(sample.heading) * p.dir * p.side;
        const aside = p.aside ?? 0;
        let want = 0, backRate = BACK_RATE;
        if (car && Math.abs(playerPos.y - sample.position.y) < SAME_LEVEL_Y) {
          // metres from the car's centre line, as far as it gets in ASIDE_LOOK_S, to the pedestrian `out` metres aside
          const clear = (out: number): number => {
            const dx = sample.position.x + ox * out - playerPos.x, dz = sample.position.z + oz * out - playerPos.z;
            const along = Math.max(-behind, Math.min(ahead, dx * fx + dz * fz));
            return Math.hypot(dx - fx * along, dz - fz * along);
          };
          // a car on the far side of the safe spot (the next carriageway, past a median) is not one to step towards
          const beyond = (playerPos.x - sample.position.x) * ox + (playerPos.z - sample.position.z) * oz > ASIDE_M / 2 && clear(ASIDE_M) < clear(0);
          if (beyond) {
            if (clear(aside) < ASIDE_CLEAR) backRate = ASIDE_RATE;
          } else if (clear(0) < ASIDE_CLEAR || clear(ASIDE_M / 2) < ASIDE_CLEAR) want = ASIDE_M;
        }
        let next = want > aside ? Math.min(want, aside + ASIDE_RATE * dt) : Math.max(want, aside - backRate * dt);
        // never onto a freeway beside the street: only as far as the way out is clear of it
        for (let out = ASIDE_LOOK_M; out - ASIDE_LOOK_M < next; out += ASIDE_LOOK_M) {
          const q = Math.min(out, next);
          if (onFreeway({ x: sample.position.x + ox * q, y: sample.position.y, z: sample.position.z + oz * q })) next = out - ASIDE_LOOK_M;
        }
        if (next > 0) p.aside = next; else delete p.aside;
        p.position = next > 0 ? { x: sample.position.x + ox * next, y: sample.position.y, z: sample.position.z + oz * next } : sample.position;
        p.heading = sample.heading;
      }
    },
    pedestrians: () => list,
    reset() {
      list.length = 0;
      spawnCooldown = 0;
    },
    snapshot: () => ({ rng: rngState.state(), nextId, spawnCooldown, peds: list.map((p) => ({ ...p, position: { ...p.position } })) }),
    check: (snap) => checkPedestrianSnapshot(snap, urbanEdges.length),
    restore(snap) {
      const err = checkPedestrianSnapshot(snap, urbanEdges.length);
      if (err) throw new Error(`traffic restore: ${err}`);
      rngState.setState(snap.rng);
      nextId = snap.nextId;
      spawnCooldown = snap.spawnCooldown;
      list.length = 0;
      for (const p of snap.peds) list.push({ ...p, position: { ...p.position } });
    },
  };
}
