// P13-F4-T1: facades on 8 hand-made footprints: no gap between parts (every open edge lies on the wall), every face
// looks outwards, no part deeper than 0.3 m; four styles; a cell's build time; no frame waits long for a crowded square.
// P13-F4-T2: gable roofs only on convex 4-corner buildings up to 12 m; the roof covers the whole footprint, no gaps.
import { describe, expect, it } from 'vitest';
import { Group, MeshLambertMaterial } from 'three';
import {
  FACADE_MAX_DEPTH, FACADE_STYLES, LIT_SHARE, appendLitWindows, buildBuildingChunkData, buildFacadeData, createFacadeBuilder, createFacadeLayer,
  GABLE_MAX_H, facadeStyle, gableRing, indexFacadeTiles, parseBuildingColour, resolveBuildingHeight, type BuildingInput,
  type ExtrudedGeometryData, type FacadeTile,
} from '../../src/engine/scenery';
import { buildingTags } from '../../tools/lib/scenery-plan';

const rect = (x: number, z: number, w: number, d: number): number[] => [x, z, x + w, z, x + w, z + d, x, z + d];

/** 8 footprints: plain, with a hole, concave (L, U, saw teeth), 3 corners, very thin, round tower, odd input. */
const FOOTPRINTS: { name: string; b: BuildingInput }[] = [
  { name: 'shop block', b: { id: 1, h: 14, kind: 'commercial', ring: rect(0, 0, 24, 12) } },
  { name: 'L with a courtyard', b: { id: 2, h: 15, kind: 'office', ring: [0, 0, 20, 0, 20, 10, 10, 10, 10, 20, 0, 20], holes: [[2, 2, 6, 2, 6, 6, 2, 6]] } },
  { name: 'U, deep notch', b: { id: 3, h: 10, kind: 'apartments', ring: [0, 0, 30, 0, 30, 20, 21, 20, 21, 4, 9, 4, 9, 20, 0, 20] } },
  { name: '3 corners', b: { id: 4, h: 7, kind: 'house', ring: [0, 0, 12, 0, 4, 9] } },
  { name: 'very thin', b: { id: 5, h: 6, kind: 'yes', ring: rect(0, 0, 30, 0.8) } },
  // Saw teeth and a slot 0.3 m wide: the 0.2 m roof edge from both sides would turn the short edges round.
  { name: 'saw teeth and a narrow slot, short edges at concave corners', b: { id: 7, h: 12, kind: 'warehouse', ring: [0, 0, 8, 0, 8, 3, 8.3, 3, 8.3, 0, 20, 0, 20, 10, 18, 10, 17.8, 9.5, 16, 10, 15.9, 9.7, 14, 10, 0, 10] } },
  {
    name: 'round glass tower',
    b: { id: 8, h: 64, kind: 'office', ring: Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * Math.PI * 2) * 15, Math.sin((i / 16) * Math.PI * 2) * 15]).flat() },
  },
  // Clockwise, closing corner repeated, two corners on a straight wall, a part that starts at 6 m.
  { name: 'clockwise, repeated and straight corners, raised part', b: { id: 9, h: 20, minH: 6, kind: 'retail', ring: [0, 0, 0, 10, 5, 10, 10, 10, 10, 0, 5, 0, 0, 0] } },
];

type V = [number, number, number];
const vtx = (g: ExtrudedGeometryData, i: number): V => [g.positions[i * 3], g.positions[i * 3 + 1], g.positions[i * 3 + 2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function rings(b: BuildingInput): number[][] { return [b.ring, ...(b.holes ?? [])]; }

/** Horizontal distance from (x, z) to the nearest wall of the footprint. */
function wallDist(b: BuildingInput, x: number, z: number): number {
  let best = Infinity;
  for (const r of rings(b)) {
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = r[i * 2], az = r[i * 2 + 1], dx = r[j * 2] - ax, dz = r[j * 2 + 1] - az;
      const L2 = dx * dx + dz * dz;
      const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
      best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
    }
  }
  return best;
}

function inRing(r: number[], x: number, z: number): boolean {
  let inside = false;
  const n = r.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = r[i * 2], zi = r[i * 2 + 1], xj = r[j * 2], zj = r[j * 2 + 1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const inFootprint = (b: BuildingInput, x: number, z: number): boolean =>
  inRing(b.ring, x, z) && !(b.holes ?? []).some((h) => inRing(h, x, z));

const key = (p: V): string => p.map((c) => Math.round(c * 1000)).join(',');

interface Check { tris: number; openOffWall: number; sameWay: number; oddEdges: number; inward: number; tooDeep: number; normalMismatch: number }

function check(b: BuildingInput, g: ExtrudedGeometryData): Check {
  const res: Check = { tris: 0, openOffWall: 0, sameWay: 0, oddEdges: 0, inward: 0, tooDeep: 0, normalMismatch: 0 };
  const edges = new Map<string, { a: V; b: V; dirs: number[] }>();
  for (let t = 0; t < g.indices.length; t += 3) {
    const ids = [g.indices[t], g.indices[t + 1], g.indices[t + 2]];
    const p = ids.map((i) => vtx(g, i)) as [V, V, V];
    const n = cross(sub(p[1], p[0]), sub(p[2], p[0]));
    const len = Math.hypot(...n);
    if (len < 1e-6) continue;
    res.tris++;
    const nu: V = [n[0] / len, n[1] / len, n[2] / len];
    const sn = [g.normals[ids[0] * 3], g.normals[ids[0] * 3 + 1], g.normals[ids[0] * 3 + 2]];
    if (nu[0] * sn[0] + nu[1] * sn[1] + nu[2] * sn[2] < 0.99) res.normalMismatch++;
    const c: V = [(p[0][0] + p[1][0] + p[2][0]) / 3, (p[0][1] + p[1][1] + p[2][1]) / 3, (p[0][2] + p[1][2] + p[2][2]) / 3];
    if (Math.abs(nu[1]) < 0.1) {
      // A wall-like face: just in front of it is outside the building, and it stands at most 0.3 m off the wall.
      if (inFootprint(b, c[0] + nu[0] * 0.01, c[2] + nu[2] * 0.01)) res.inward++;
      if (wallDist(b, c[0], c[2]) > FACADE_MAX_DEPTH + 1e-3) res.tooDeep++;
    }
    for (let k = 0; k < 3; k++) {
      const a = p[k], e = p[(k + 1) % 3];
      if (Math.hypot(...sub(a, e)) < 1e-4) continue;
      const ka = key(a), ke = key(e);
      const id = ka < ke ? `${ka}|${ke}` : `${ke}|${ka}`;
      const rec = edges.get(id) ?? { a, b: e, dirs: [] };
      rec.dirs.push(ka < ke ? 1 : -1);
      edges.set(id, rec);
    }
  }
  for (const { a, b: e, dirs } of edges.values()) {
    const mid: V = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2];
    const onWall = [a, e, mid].every((q) => wallDist(b, q[0], q[2]) < 2e-3);
    if (onWall) continue; // the open side of a part, flat on the wall
    if (dirs.length === 1) { res.openOffWall++; continue; }
    if (dirs.length !== 2) { res.oddEdges++; continue; }
    if (dirs[0] === dirs[1]) res.sameWay++; // neighbours wound the same way: one of them faces in
  }
  return res;
}

describe('facades (P13-F4-T1)', () => {
  for (const { name, b } of FOOTPRINTS) {
    it(`${name}: closed parts flat on the wall, every face outwards, at most 0.3 m deep`, () => {
      const g = buildFacadeData([b], () => 3);
      const r = check(b, g);
      expect(r.tris, 'has parts').toBeGreaterThan(0);
      expect(r).toEqual({ ...r, openOffWall: 0, sameWay: 0, oddEdges: 0, inward: 0, tooDeep: 0, normalMismatch: 0 });
      // Ground of the parts: the building's base (3 m) or its lowest level; nothing above the roof.
      let minY = Infinity, maxY = -Infinity;
      for (let i = 1; i < g.positions.length; i += 3) { minY = Math.min(minY, g.positions[i]); maxY = Math.max(maxY, g.positions[i]); }
      expect(minY).toBeCloseTo(3 + (b.minH ?? 0), 5);
      if (gableRing(b)) {
        expect(maxY).toBeGreaterThan(3 + (b.h ?? 0) + 0.1);
        expect(maxY).toBeLessThanOrEqual(3 + (b.h ?? 0) + 4 + 1e-4);
      } else expect(maxY).toBeCloseTo(3 + (b.h ?? 0), 5);
    });
  }

  // P13-F4-T2: gable roofs.
  const GABLES: { name: string; b: BuildingInput; gable: boolean }[] = [
    { name: 'house 10 x 8', b: { id: 20, h: 7, kind: 'house', ring: rect(0, 0, 10, 8) }, gable: true },
    { name: 'trapezoid, clockwise, 12 m', b: { id: 21, h: 12, kind: 'yes', ring: [0, 0, 2, 9, 12, 10, 14, -1] }, gable: true },
    { name: 'rotated square, 9 m', b: { id: 22, kind: 'yes', ring: [0, -6, 6, 0, 0, 6, -6, 0] }, gable: true },
    { name: '4 corners but 15 m', b: { id: 23, h: 15, kind: 'house', ring: rect(0, 0, 10, 8) }, gable: false },
    { name: '4 corners, concave (dart)', b: { id: 24, h: 7, kind: 'house', ring: [0, 0, 10, 0, 3, 3, 0, 10] }, gable: false },
    { name: '5 corners', b: { id: 25, h: 7, kind: 'house', ring: [0, 0, 10, 0, 10, 8, 5, 11, 0, 8] }, gable: false },
    { name: 'a square with a hole', b: { id: 26, h: 7, kind: 'house', ring: rect(0, 0, 20, 20), holes: [rect(8, 8, 4, 4)] }, gable: false },
    // P14-F5-T5: a wide low block stays flat, unless its tag says pitched
    { name: 'wide low block 30 x 50, 6 m', b: { id: 28, h: 6, kind: 'commercial', ring: rect(0, 0, 30, 50) }, gable: false },
    { name: 'long shed 12 x 60', b: { id: 29, h: 6, kind: 'yes', ring: rect(0, 0, 12, 60) }, gable: true },
    { name: 'wide block 30 x 50 tagged gabled', b: { id: 30, h: 6, kind: 'commercial', ring: rect(0, 0, 30, 50), roofShape: 'gabled' }, gable: true },
    { name: '4 corners and a straight one (5 points)', b: { id: 27, h: 7, kind: 'house', ring: [0, 0, 5, 0, 10, 0, 10, 8, 0, 8] }, gable: true },
  ];
  const ringArea = (r: number[]): number => {
    let a = 0;
    const n = r.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) a += r[j * 2] * r[i * 2 + 1] - r[i * 2] * r[j * 2 + 1];
    return Math.abs(a / 2);
  };
  for (const { name, b, gable } of GABLES) {
    it(`gable roof: ${name} ${gable ? 'gets one' : 'stays flat'}; parts closed and facing out`, () => {
      expect(gableRing(b) !== null).toBe(gable);
      const top = 3 + (b.h ?? 9);
      const g = buildFacadeData([b], () => 3);
      const r = check(b, g);
      expect(r).toEqual({ ...r, openOffWall: 0, sameWay: 0, oddEdges: 0, inward: 0, tooDeep: 0, normalMismatch: 0 });
      // The slopes: triangles above the roof that do not stand upright. Their plan covers the footprint exactly.
      let slopeArea = 0, above = 0;
      for (let t = 0; t < g.indices.length; t += 3) {
        const p = [0, 1, 2].map((k) => vtx(g, g.indices[t + k])) as [V, V, V];
        if (p.some((q) => q[1] > top + 1e-4)) above++;
        if (!p.every((q) => q[1] >= top - 1e-4)) continue;
        const n = cross(sub(p[1], p[0]), sub(p[2], p[0]));
        const len = Math.hypot(...n);
        if (len < 1e-6 || Math.abs(n[1]) / len < 0.1 || !p.some((q) => q[1] > top + 1e-4)) continue;
        expect(n[1], 'slope faces up').toBeGreaterThan(0);
        slopeArea += Math.abs(n[1]) / 2;
      }
      if (gable) {
        expect(slopeArea).toBeCloseTo(ringArea(b.ring), 3);
        expect(b.h ?? 9).toBeLessThanOrEqual(GABLE_MAX_H);
      } else expect(above).toBe(0);
    });
  }

  it('4 styles, chosen by kind, height and id', () => {
    expect(facadeStyle({ id: 1, h: 60, kind: 'office' })).toBe('glass');
    expect(facadeStyle({ id: 1, h: 14, kind: 'commercial' })).toBe('brick');
    expect(facadeStyle({ id: 1, h: 7, kind: 'house' })).toBe('wood');
    expect(facadeStyle({ id: 1, kind: 'warehouse' })).toBe('warehouse');
    expect(facadeStyle({ id: 2, h: 7, kind: 'yes' })).toBe('wood');
    expect(facadeStyle({ id: 3, h: 7, kind: 'yes' })).toBe('brick');
    const seen = new Set(FOOTPRINTS.map(({ b }) => facadeStyle(b)));
    expect([...seen].sort()).toEqual([...FACADE_STYLES].sort());
  });

  it('shop fronts on the ground floor of shop kinds, a door on the longest wall', () => {
    const shop = buildFacadeData([FOOTPRINTS[0].b], () => 0);
    const house = buildFacadeData([FOOTPRINTS[3].b], () => 0);
    // The shop band ends at one floor (3.2 m): vertices there on the shop; none on the house, whose skin starts at the ground.
    const at = (g: ExtrudedGeometryData, y: number) => { let n = 0; for (let i = 1; i < g.positions.length; i += 3) if (Math.abs(g.positions[i] - y) < 1e-4) n++; return n; };
    expect(at(shop, 3.2)).toBeGreaterThan(0);
    expect(at(house, 3.2)).toBe(0);
    // Door of the shop: 1.4 m wide on the north wall (24 m, z = 0), 0.22 m out (0.16 band + 0.06).
    let doorFront = 0;
    for (let i = 0; i < shop.positions.length; i += 3) if (Math.abs(shop.positions[i + 2] + 0.22) < 1e-4 && Math.abs(shop.positions[i] - 12) <= 0.7 + 1e-4) doorFront++;
    expect(doorFront).toBeGreaterThanOrEqual(4);
  });

  // A map cell of 2,500 buildings in 1 km by 1 km, the kinds and sizes mixed like downtown.
  const cell: BuildingInput[] = [];
  const kinds = ['commercial', 'house', 'apartments', 'yes', 'office', 'warehouse', 'retail'];
  for (let i = 0; i < 2500; i++) {
    const x = (i % 50) * 20, z = Math.floor(i / 50) * 20;
    const kind = kinds[i % kinds.length];
    const ring = i % 3 === 0 ? [x, z, x + 15, z, x + 15, z + 6, x + 7, z + 6, x + 7, z + 15, x, z + 15] : rect(x, z, 8 + (i % 7), 9 + (i % 5));
    cell.push({ id: i, h: 5 + (i * 37) % 40, kind, ring });
  }
  const groundOf = (b: BuildingInput): number => b.ring[0] * 0.01;

  it("a map cell: building it takes at most twice today's time (the facades are built later, in squares)", () => {
    const time = (f: () => void): number => {
      const ts: number[] = [];
      for (let k = 0; k < 7; k++) { const t0 = performance.now(); f(); ts.push(performance.now() - t0); }
      return ts.sort((a, b) => a - b)[3];
    };
    const today = time(() => { buildBuildingChunkData(cell, groundOf); });
    const now = time(() => {
      buildBuildingChunkData(cell, groundOf);
      indexFacadeTiles(cell, groundOf, new Map<string, FacadeTile>());
    });
    expect(now).toBeLessThanOrEqual(2 * today);
  });

  it('no frame waits longer than 50 ms: the crowded square is built in slices', () => {
    const tiles = new Map<string, FacadeTile>();
    indexFacadeTiles(cell, groundOf, tiles);
    const biggest = [...tiles.values()].sort((a, b) => b.items.length - a.items.length)[0];
    // All 2,500 buildings in one builder, the worst case: every slice stays short.
    const builder = createFacadeBuilder(cell, groundOf);
    let worst = 0, slices = 0;
    while (!builder.done()) {
      const t0 = performance.now();
      builder.step(4);
      worst = Math.max(worst, performance.now() - t0);
      slices++;
    }
    expect(slices).toBeGreaterThan(1);
    expect(worst).toBeLessThan(50);
    expect(builder.data().indices.length).toBe(buildFacadeData(cell, groundOf).indices.length);
    expect(biggest.items.length).toBeGreaterThan(50);
  });

  it('the layer builds the squares within 600 m, one slice a frame, and drops them when the player leaves', () => {
    const parent = new Group();
    // A stand-in material: the real one needs a canvas.
    const layer = createFacadeLayer(parent, undefined, () => new MeshLambertMaterial());
    layer.add(cell, groundOf);
    let frames = 0;
    while (layer.stats().tiles < 25 && frames < 2000) { layer.update(500, 500); frames++; }
    // 1 km cell: 5 x 5 squares of 200 m, all within 600 m of its middle.
    expect(layer.stats().tiles).toBe(25);
    expect(parent.children.length).toBe(25);
    layer.update(5000, 5000);
    expect(layer.stats().tiles).toBe(0);
    expect(parent.children.length).toBe(0);
    layer.dispose();
  });
});

// P14-F5-T4: at night a fixed share of every building's windows is lit, chosen by its OSM id.
describe('lit windows (P14-F5-T4)', () => {
  const tower: BuildingInput = { id: 9001, h: 64, kind: 'office', ring: rect(0, 0, 30, 24) };
  const lit = (b: BuildingInput, baseY = 0) => { const L = { pos: [] as number[], idx: [] as number[] }; return { ...appendLitWindows(b, baseY, L), L }; };

  it('20 to 45 % of the windows of every building with a window skin are lit; a warehouse or a hut has none', () => {
    let windows = 0, on = 0, big = 0;
    for (const { name, b } of FOOTPRINTS) {
      const r = lit(b);
      if (facadeStyle(b) === 'warehouse') { expect(r.windows, name).toBe(0); continue; }
      windows += r.windows;
      on += r.lit;
      if (r.windows < 200) continue; // a share of few windows says little: those count in the sum
      big++;
      expect(r.lit / r.windows, `${name}: ${r.lit} of ${r.windows}`).toBeGreaterThanOrEqual(0.2);
      expect(r.lit / r.windows, `${name}: ${r.lit} of ${r.windows}`).toBeLessThanOrEqual(0.45);
    }
    expect(big).toBeGreaterThanOrEqual(1);
    expect(windows).toBeGreaterThan(500);
    expect(on / windows).toBeGreaterThanOrEqual(0.2);
    expect(on / windows).toBeLessThanOrEqual(0.45);
    const t = lit(tower);
    expect(t.windows).toBeGreaterThan(800);
    expect(Math.abs(t.lit / t.windows - LIT_SHARE)).toBeLessThan(0.05);
    expect(t.L.pos.length).toBe(t.lit * 12);
    expect(t.L.idx.length).toBe(t.lit * 6);
    expect(lit({ id: 5, h: 2, kind: 'yes', ring: rect(0, 0, 4, 4) }).windows).toBe(0);
  });

  it('the same id lights the same windows every time, another id others', () => {
    expect(lit(tower).L.pos).toEqual(lit(tower).L.pos);
    const other = lit({ ...tower, id: 9002 });
    expect(other.windows).toBe(lit(tower).windows);
    expect(other.L.pos).not.toEqual(lit(tower).L.pos);
  });

  it('a lit pane lies on its wall, just in front of the window skin, inside the skin\'s height, facing out', () => {
    const baseY = 7;
    const { L } = lit(tower, baseY);
    for (let q = 0; q < L.pos.length; q += 12) {
      const xs = [0, 3, 6, 9].map((k) => L.pos[q + k]), ys = [0, 3, 6, 9].map((k) => L.pos[q + k + 1]), zs = [0, 3, 6, 9].map((k) => L.pos[q + k + 2]);
      // outside the footprint by the skin's depth and a little more: 0.04 + 0.03 m
      const out = Math.max(-Math.min(...xs), Math.max(...xs) - 30, -Math.min(...zs), Math.max(...zs) - 24);
      expect(out).toBeCloseTo(0.07, 6);
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(baseY + 3.2); // above the shop floor
      expect(Math.max(...ys)).toBeLessThanOrEqual(baseY + 64 - 0.6); // under the roof edge
      expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(3.2 * (52 - 14) / 64, 6);
      // winding: the geometric normal points away from the building's middle
      const i = (q / 12) * 6, [a, b, c] = [L.idx[i], L.idx[i + 1], L.idx[i + 2]].map((v) => [L.pos[v * 3], L.pos[v * 3 + 1], L.pos[v * 3 + 2]]);
      const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      expect(nx * (a[0] - 15) + nz * (a[2] - 12)).toBeGreaterThan(0);
    }
  });

  it('by day nothing changes: the facade data is what it was; the layer puts the panes in the night group only', () => {
    const builder = createFacadeBuilder([tower], () => 0);
    while (!builder.step(1000)) { /* one slice is enough */ }
    expect(Buffer.from(builder.data().positions.buffer).equals(Buffer.from(buildFacadeData([tower], () => 0).positions.buffer))).toBe(true);
    expect(builder.lit().indices.length).toBe(lit(tower).lit * 6);
    const parent = new Group(), lights = new Group();
    const layer = createFacadeLayer(parent, undefined, () => new MeshLambertMaterial(), lights);
    layer.add([tower], () => 0);
    for (let f = 0; f < 50 && layer.stats().tiles < 1; f++) layer.update(15, 12);
    expect(parent.children.length).toBe(1);
    expect(lights.children.length).toBe(1);
    layer.update(5000, 5000);
    expect(lights.children.length).toBe(0);
    layer.dispose();
  });
});

// P14-F4-T1 (card Z3 = B): the cache may carry `roofShape`, `material`, `colour` (OSM `roof:shape`,
// `building:material`, `building:colour`). Without them the output stays bit for bit what it was before.
describe('building tags (P14-F4-T1)', () => {
  const HOUSES: BuildingInput[] = [
    { id: 20, h: 7, kind: 'house', ring: rect(0, 0, 10, 8) },
    { id: 21, h: 12, kind: 'yes', ring: [0, 0, 2, 9, 12, 10, 14, -1] },
    { id: 23, h: 15, kind: 'house', ring: rect(0, 0, 10, 8) },
    { id: 28, h: 5, kind: 'yes', ring: rect(40, 0, 6, 9) },
  ];
  const OLD = [...FOOTPRINTS.map((f) => f.b), ...HOUSES];
  /** FNV-1a over the bytes of every array of the geometry. */
  const hash = (g: ExtrudedGeometryData): string => {
    let h = 0x811c9dc5;
    for (const a of [g.positions, g.normals, g.uvs, g.colors, g.indices]) {
      const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
      for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193) >>> 0;
    }
    return h.toString(16);
  };
  const baseY = (b: BuildingInput): number => 3 + (b.id % 3);

  it('an old cache (no tag fields) draws exactly what it drew before the tags', () => {
    // Recorded on claude/p14-f1-zones@9dd0623, before the tags existed.
    expect(hash(buildFacadeData(OLD, baseY))).toBe('86c575dc');
    expect(hash(buildBuildingChunkData(OLD, baseY))).toBe('1afd9672');
  });

  /** Triangles that lie above the flat roof (a gable). */
  const above = (b: BuildingInput): number => {
    const g = buildFacadeData([b], () => 0);
    const top = resolveBuildingHeight(b) + 1e-4;
    let n = 0;
    for (let t = 0; t < g.indices.length; t += 3) if ([0, 1, 2].some((k) => vtx(g, g.indices[t + k])[1] > top)) n++;
    return n;
  };
  const house: BuildingInput = { id: 20, h: 7, kind: 'house', ring: rect(0, 0, 10, 8) };

  it('roof:shape=flat: a small house that would get a gable stays flat; gabled or hipped get one, also over 12 m', () => {
    expect(gableRing(house)).not.toBeNull();
    expect(above(house)).toBeGreaterThan(0);
    expect(gableRing({ ...house, roofShape: 'flat' })).toBeNull();
    expect(above({ ...house, roofShape: 'flat' })).toBe(0);
    expect(gableRing({ ...house, roofShape: 'skillion' })).toBeNull();
    expect(above({ ...house, roofShape: 'gabled' })).toBe(above(house));
    expect(gableRing({ ...house, roofShape: 'hipped' })).not.toBeNull();
    const tall: BuildingInput = { ...house, h: 15 };
    expect(gableRing(tall)).toBeNull();
    expect(gableRing({ ...tall, roofShape: 'gabled' })).not.toBeNull();
    // The shape tag never makes a gable on a footprint that cannot carry one.
    expect(gableRing({ id: 25, h: 7, kind: 'house', ring: [0, 0, 10, 0, 10, 8, 5, 11, 0, 8], roofShape: 'gabled' })).toBeNull();
  });

  it('fine zones (P14-F5-T7): 3 storeys or more, or a commercial kind, stay flat; a tagged pitched roof and a low house keep the gable', () => {
    const three: BuildingInput = { id: 40, h: 9.6, kind: 'yes', ring: rect(0, 0, 10, 8) };
    // outside the fine zones nothing changes
    expect(gableRing(three)).not.toBeNull();
    expect(gableRing({ ...three, town: true })).toBeNull();
    expect(above({ ...three, town: true })).toBe(0);
    // an untagged building (9 m by default) counts as 3 storeys; a house of 2 storeys keeps its gable
    expect(gableRing({ id: 41, kind: 'yes', ring: rect(0, 0, 10, 8), town: true })).toBeNull();
    expect(gableRing({ ...house, town: true })).not.toBeNull();
    expect(above({ ...house, town: true })).toBe(above(house));
    // a low shop stays flat in a fine zone, and has a gable outside
    const shop: BuildingInput = { id: 42, h: 6, kind: 'retail', ring: rect(0, 0, 10, 8) };
    expect(gableRing(shop)).not.toBeNull();
    expect(gableRing({ ...shop, town: true })).toBeNull();
    // the tag wins
    expect(gableRing({ ...three, town: true, roofShape: 'gabled' })).not.toBeNull();
    expect(gableRing({ ...shop, town: true, roofShape: 'hipped' })).not.toBeNull();
  });

  it('building:colour: the walls and the window skin take that colour; a bad value keeps the old look', () => {
    const block: BuildingInput = { id: 1, h: 14, kind: 'commercial', ring: rect(0, 0, 24, 12) };
    const want = parseBuildingColour('#336699')!;
    expect(want).not.toBeNull();
    const has = (g: ExtrudedGeometryData, c: number[]): number => {
      let n = 0;
      for (let i = 0; i < g.colors.length; i += 3) {
        if (Math.abs(g.colors[i] - c[0]) < 1e-6 && Math.abs(g.colors[i + 1] - c[1]) < 1e-6 && Math.abs(g.colors[i + 2] - c[2]) < 1e-6) n++;
      }
      return n;
    };
    const tagged = { ...block, colour: '#336699' };
    expect(has(buildFacadeData([block], () => 0), want)).toBe(0);
    expect(has(buildFacadeData([tagged], () => 0), want)).toBeGreaterThan(0);
    expect(has(buildBuildingChunkData([block], () => 0), want)).toBe(0);
    expect(has(buildBuildingChunkData([tagged], () => 0), want)).toBeGreaterThan(0);
    // The geometry stays the same; only colours change.
    expect(Array.from(buildFacadeData([tagged], () => 0).positions)).toEqual(Array.from(buildFacadeData([block], () => 0).positions));
    expect(parseBuildingColour('light_grey')).toEqual(parseBuildingColour('#d3d3d3'));
    expect(parseBuildingColour('#abc')).toEqual(parseBuildingColour('#aabbcc'));
    for (const bad of ['', 'brickish', '#12345', 'rgb(1,2,3)']) {
      expect(parseBuildingColour(bad)).toBeNull();
      expect(hash(buildFacadeData([{ ...block, colour: bad }], () => 0))).toBe(hash(buildFacadeData([block], () => 0)));
    }
  });

  it('building:material picks the style when it names one, else the old rule', () => {
    const block: BuildingInput = { id: 1, h: 14, kind: 'commercial', ring: rect(0, 0, 24, 12) };
    expect(facadeStyle(block)).toBe('brick');
    expect(facadeStyle({ ...block, material: 'glass' })).toBe('glass');
    expect(facadeStyle({ ...block, material: 'wood' })).toBe('wood');
    expect(facadeStyle({ ...block, material: 'metal' })).toBe('warehouse');
    expect(facadeStyle({ ...block, material: 'concrete' })).toBe('brick');
  });

  it('the fetch keeps only the tags a way has, trimmed and lower case', () => {
    expect(buildingTags(undefined)).toEqual({});
    expect(buildingTags({ building: 'yes', height: '12' })).toEqual({});
    expect(buildingTags({ 'roof:shape': ' Gabled ', 'building:material': 'brick', 'building:colour': '#AA3300', 'roof:colour': 'red' }))
      .toEqual({ roofShape: 'gabled', material: 'brick', colour: '#aa3300' });
    expect(buildingTags({ 'roof:shape': '  ' })).toEqual({});
  });
});
