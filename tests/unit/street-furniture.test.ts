// P13-F2-T1: street trees behind the sidewalk's wall of town streets, every 12 m, three city kinds: the same each run,
// none in front of a road sign, none by a building, none on any road or sidewalk; drawn one mesh per kind.
import type { InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import {
  FURNITURE_FROM_M,
  FURNITURE_JUNCTION_M,
  FURNITURE_TO_M,
  SIGN_CLEAR,
  createFurnitureFinder,
  createFurnitureLayer,
  STREET_TREE_KINDS,
  STREET_TREE_M,
  createStreetTreeFinder,
  createFootprintIndex,
  createLampFinder,
  createTreeFinder,
  streetTreeObstacles,
  createTreeLayer,
  TREE_CROWN_FROM,
  type StreetTreeOptions,
} from '../../src/engine/scenery';
import { TELEPORTS, cityWorld } from '../../src/games/rainier-drive';
import { SIDEWALK, SIDEWALK_M, createCurbed } from '../../src/games/rainier-drive/sidewalk';
import { extractRoadSigns } from '../../src/games/rainier-drive/signs';
import { forest } from '../../src/games/rainier-drive/forest';

const { graph, corridor, enu } = cityWorld();
const needle = enu.toLocal(TELEPORTS.spaceNeedle);
const SLICE = 500;
const signs = extractRoadSigns(graph);
const curbed = createCurbed(graph, enu);
/** A town street with a sidewalk and its curb (the rule that gives sidewalks). */
const opts: StreetTreeOptions = { street: (e) => !SIDEWALK.hard!(e) && curbed(e), signs };
const finder = () => createStreetTreeFinder(graph, opts);

/** Plan distance from (x, z) to the edge of the nearest road. */
const toRoad = (x: number, z: number): number => {
  let best = Infinity;
  for (const e of graph.edgesNear(x - 60, z - 60, x + 60, z + 60)) {
    for (let k = 1; k < e.points.length; k++) {
      const a = e.points[k - 1], b = e.points[k], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
      const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
      best = Math.min(best, Math.hypot(x - a.x - s * dx, z - a.z - s * dz) - e.width / 2);
    }
  }
  return best;
};

describe('street trees (P13-F2-T1)', () => {
  it('the same place grows the same trees, whatever was asked before', () => {
    const a = finder().near(needle, SLICE);
    const f = finder();
    f.near({ x: needle.x + 700, z: needle.z - 300 }, 300);
    f.near(enu.toLocal(TELEPORTS.pikePlace), 400);
    expect(a.length).toBeGreaterThan(200);
    expect(f.near(needle, SLICE)).toEqual(a);
  });

  it('stand behind the sidewalk wall, off every road and sidewalk, at most about 1,700 in the slice, of the three city kinds', () => {
    const trees = finder().near(needle, SLICE);
    expect(trees.length).toBeLessThan(1700);
    const kinds = new Set(trees.map((t) => t.kind));
    expect([...kinds].sort()).toEqual([...STREET_TREE_KINDS].sort());
    for (const t of trees) {
      const d = toRoad(t.x, t.z);
      expect(d).toBeGreaterThan(SIDEWALK_M); // behind the wall: no car reaches a trunk
      expect(d).toBeGreaterThan(STREET_TREE_M - 0.02);
      expect(corridor.onRoad!({ x: t.x, y: t.roadY, z: t.z })).toBe(false);
      expect(t.height).toBeGreaterThan(4);
      expect(t.height).toBeLessThan(14);
    }
  });

  it('a row has a tree every 12 m', () => {
    const trees = finder().near(needle, SLICE);
    // the nearest other tree of most trees is one step along the row (or across the street)
    let step = 0;
    for (const t of trees.slice(0, 300)) {
      let best = Infinity;
      for (const o of trees) if (o !== t) best = Math.min(best, Math.hypot(o.x - t.x, o.z - t.z));
      if (Math.abs(best - 12) < 1.5) step++;
    }
    expect(step / Math.min(300, trees.length)).toBeGreaterThan(0.5);
  });

  it('no tree within 15 m of a road sign', () => {
    const near = signs.filter((s) => Math.hypot(s.x - needle.x, s.z - needle.z) < SLICE);
    expect(near.length).toBeGreaterThan(10);
    for (const t of finder().near(needle, SLICE)) {
      for (const s of near) expect(Math.hypot(s.x - t.x, s.z - t.z)).toBeGreaterThanOrEqual(SIGN_CLEAR);
    }
    // and the signs take trees away: without them there are more
    const free = createStreetTreeFinder(graph, { street: opts.street }).near(needle, SLICE);
    expect(free.length).toBeGreaterThan(finder().near(needle, SLICE).length);
  });

  it('no tree within 1 m of a building', () => {
    // a block of buildings: every footprint is a 20 m square on a 40 m grid
    const inBlock = (x: number, z: number, r: number): boolean => {
      const u = ((x % 40) + 40) % 40, v = ((z % 40) + 40) % 40;
      return u > 10 - r && u < 30 + r && v > 10 - r && v < 30 + r;
    };
    const all = createStreetTreeFinder(graph, opts).near(needle, SLICE);
    const trees = createStreetTreeFinder(graph, { ...opts, building: inBlock }).near(needle, SLICE);
    expect(trees.length).toBeGreaterThan(0);
    expect(trees.length).toBeLessThan(all.length);
    for (const t of trees) expect(inBlock(t.x, t.z, 1)).toBe(false);
  });

  // P14-F5-T2: what the pictures showed: trees standing in bus shelters, lamp posts and walls, and wide conifers on sidewalks.
  it('no crown reaches a bus stop, a lamp post or a building; crowns are compact, on a trunk bare above 2.2 m', () => {
    const furniture = createFurnitureFinder(graph, { street: opts.street });
    const lamps = createLampFinder(graph, (p) => corridor.onRoad?.(p) ?? false);
    const house = (x: number, z: number, r: number): boolean => Math.hypot(x - (needle.x + 120), z - (needle.z + 40)) < 30 + r; // a round building
    const f = createStreetTreeFinder(graph, { ...opts, building: house, obstacles: streetTreeObstacles(furniture, lamps) });
    for (const place of [needle, enu.toLocal(TELEPORTS.pikePlace), enu.toLocal(TELEPORTS.stadiums)]) {
      const trees = f.near(place, SLICE);
      expect(trees.length).toBeGreaterThan(200);
      const stops = furniture.near(place, SLICE + 20).filter((q) => q.kind === 'busStop');
      const posts = lamps.near({ x: place.x, y: 0, z: place.z }, SLICE + 20, 100_000);
      expect(stops.length).toBeGreaterThan(5);
      expect(posts.length).toBeGreaterThan(50);
      for (const t of trees) {
        for (const q of stops) expect(Math.hypot(q.x - t.x, q.z - t.z), 'crown to a bus shelter (2.5 m half length)').toBeGreaterThanOrEqual(t.radius + 2.5);
        for (const q of posts) expect(Math.hypot(q.foot.x - t.x, q.foot.z - t.z), 'crown to a lamp post').toBeGreaterThanOrEqual(t.radius + 0.3);
        expect(house(t.x, t.z, t.radius), 'crown in a building').toBe(false);
        expect(t.radius).toBeLessThanOrEqual(2.5);
        expect(t.height * TREE_CROWN_FROM[t.kind]).toBeGreaterThan(2.2);
      }
    }
  });

  it('building outlines by square: a point is near when it lies inside one or within r of its walls', () => {
    const index = createFootprintIndex();
    index.add([[0, 0, 60, 0, 60, 20, 0, 20], [100, 100, 110, 100, 105, 110]]);
    index.add([[0, 0, 60, 0, 60, 20, 0, 20]]); // the same cell loaded again: not kept twice
    expect(index.size).toBe(2);
    expect(index.near(30, 10, 0)).toBe(true); // inside
    expect(index.near(30, 22, 1)).toBe(false);
    expect(index.near(30, 22, 2.5)).toBe(true); // 2 m from the wall
    expect(index.near(-49, 10, 2)).toBe(false);
    expect(index.near(63, 23, 4)).toBe(false); // 4.2 m from the corner
    expect(index.near(63, 23, 4.5)).toBe(true);
    expect(index.near(105, 104, 0)).toBe(true);
    expect(index.near(300, 300, 50)).toBe(false);
  });

  it('no conifer within 6 m behind the sidewalk of a town street', () => {
    const woods = createTreeFinder(graph, forest((p) => enu.toLatLon(p), () => false, opts.street));
    let seen = 0, nearStreets = 0;
    // from the Space Needle south along I-5 to SeaTac: the districts between the centre and the forest
    for (let k = 0; k <= 40; k++) {
      const c = { x: needle.x + k * 80, z: needle.z + k * 500 };
      for (const t of woods.near(c, 300)) {
        seen++;
        for (const e of graph.edgesNear(t.x - 40, t.z - 40, t.x + 40, t.z + 40)) {
          if (!opts.street(e)) continue;
          for (let i = 1; i < e.points.length; i++) {
            const a = e.points[i - 1], b = e.points[i], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
            const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((t.x - a.x) * dx + (t.z - a.z) * dz) / l2));
            const d = Math.hypot(t.x - a.x - u * dx, t.z - a.z - u * dz) - e.width / 2 - SIDEWALK_M;
            if (d < 20) nearStreets++;
            expect(d, `${t.kind} at ${t.x.toFixed(0)}, ${t.z.toFixed(0)} behind the sidewalk of ${e.name}`).toBeGreaterThanOrEqual(6 - 1e-6);
          }
        }
      }
    }
    console.log(`conifers seen: ${seen}; pairs of a conifer and a town street within 20 m of its sidewalk: ${nearStreets}`);
    expect(seen).toBeGreaterThan(500);
    expect(nearStreets).toBeGreaterThan(20);
  });

  it('a mountain road gets no street trees', () => {
    expect(finder().near(enu.toLocal(TELEPORTS.paradise), 300)).toEqual([]);
  });

  it('the tree layer draws them in one mesh per city kind', () => {
    const layer = createTreeLayer(finder(), (t) => t.roadY);
    layer.update({ ...needle, y: 0 });
    const meshes = layer.group.children as InstancedMesh[];
    expect(meshes.map((m) => m.name)).toEqual(['fir', 'cedar', ...STREET_TREE_KINDS]); // forest kinds first, as before
    expect(meshes.filter((m) => m.count > 0).map((m) => m.name).sort()).toEqual([...STREET_TREE_KINDS].sort());
    expect(meshes.reduce((n, m) => n + m.count, 0)).toBe(layer.count());
    layer.dispose();
  });
});

describe('street furniture (P13-F2-T2)', () => {
  const furniture = (seed = 0) => createFurnitureFinder(graph, { street: opts.street, seed });

  it('the same seed gives the same things, another seed others', () => {
    const a = furniture().near(needle, SLICE);
    const f = furniture();
    f.near(enu.toLocal(TELEPORTS.pikePlace), 300);
    expect(a.length).toBeGreaterThan(50);
    expect(f.near(needle, SLICE)).toEqual(a);
    expect(furniture(7).near(needle, SLICE)).not.toEqual(a);
    expect(new Set(a.map((x) => x.kind))).toEqual(new Set(['bench', 'bin', 'hydrant', 'busStop']));
  });

  it('stands 2.2 to 2.6 m from its road, off every road, 0.5 m or more from the line people walk on, 10 m or more from a junction', () => {
    const items = furniture().near(needle, SLICE);
    const walk = SIDEWALK_M / 2; // people walk along the middle of the sidewalk
    const junctions: { x: number; z: number; r: number }[] = [];
    for (const [id, n] of graph.nodes) {
      if (Math.abs(n.pos.x - needle.x) > SLICE + 60 || Math.abs(n.pos.z - needle.z) > SLICE + 60) continue;
      const at = graph.edgesNear(n.pos.x - 1, n.pos.z - 1, n.pos.x + 1, n.pos.z + 1).filter((e) => e.from === id || e.to === id);
      const ends = at.reduce((k, e) => k + (e.from === id ? 1 : 0) + (e.to === id ? 1 : 0), 0);
      if (ends >= 3) junctions.push({ x: n.pos.x, z: n.pos.z, r: Math.max(...at.map((e) => e.width / 2)) });
    }
    for (const f of items) {
      const d = toRoad(f.x, f.z);
      expect(d).toBeGreaterThan(FURNITURE_FROM_M - 0.02);
      expect(d).toBeLessThan(FURNITURE_TO_M + 0.02);
      expect(Math.abs(d - walk)).toBeGreaterThanOrEqual(0.5);
      expect(corridor.onRoad!({ x: f.x, y: f.y, z: f.z })).toBe(false);
      for (const j of junctions) expect(Math.hypot(f.x - j.x, f.z - j.z) - j.r).toBeGreaterThanOrEqual(FURNITURE_JUNCTION_M - 0.01);
    }
  });

  it('a mountain road has none; the layer draws them in 4 draw calls', () => {
    expect(furniture().near(enu.toLocal(TELEPORTS.paradise), 300)).toEqual([]);
    const layer = createFurnitureLayer(furniture());
    layer.update({ ...needle, y: 0 });
    const meshes = layer.group.children as InstancedMesh[];
    expect(meshes.length).toBe(4);
    expect(meshes.every((m) => m.count > 0)).toBe(true);
    layer.dispose();
  });
});
