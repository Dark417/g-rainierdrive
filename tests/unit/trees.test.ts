// P10-F10-T3: trees beside the roads: the same every time, never on a road, dense in the wet hills, none above the tree line.
import type { InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { MAX_TREES, createTreeFinder, createTreeLayer, type Tree } from '../../src/engine/scenery';
import { cityWorld, game } from '../../src/games/rainier-drive';
import { TREE_LINE_M, forest, forestDensity } from '../../src/games/rainier-drive/forest';

const { enu, graph, corridor } = cityWorld();
const finder = () => createTreeFinder(graph, forest((p) => enu.toLatLon(p), () => false));
const at = (lat: number, lon: number) => enu.toLocal({ lat, lon });

describe('tree places', () => {
  it('the same place grows the same trees, whatever was seen before and wherever the circle lies', () => {
    const p = at(46.757, -121.96); // SR 706 below Rainier
    const a = finder().near(p, 300);
    const f = finder();
    f.near(at(47.6, -122.33), 300);
    f.near({ x: p.x + 250, z: p.z }, 300);
    expect(a.length).toBeGreaterThan(300);
    expect(f.near(p, 300)).toEqual(a);
  });

  it('along the whole hero route: no trunk within 2 m of any drivable ground, never over the ceiling', () => {
    const f = finder();
    const pts = game.routes.hero.map((p) => enu.toLocal(p));
    let most = 0, seen = 0, worst = Infinity, slowest = 0;
    for (let i = 0; i < pts.length; i += 60) { // about every 2.5 km
      const t0 = performance.now();
      const trees = f.near(pts[i], 420);
      slowest = Math.max(slowest, performance.now() - t0);
      most = Math.max(most, trees.length);
      for (const t of trees) {
        if (t.x < pts[i].x - 150 || t.x > pts[i].x + 150 || t.z < pts[i].z - 150 || t.z > pts[i].z + 150) continue;
        seen++;
        for (const e of graph.edgesNear(t.x - 60, t.z - 60, t.x + 60, t.z + 60)) {
          for (let k = 1; k < e.points.length; k++) {
            const a = e.points[k - 1], b = e.points[k], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
            const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((t.x - a.x) * dx + (t.z - a.z) * dz) / l2));
            worst = Math.min(worst, Math.hypot(t.x - a.x - s * dx, t.z - a.z - s * dz) - e.width / 2);
          }
        }
        expect(corridor.contains({ x: t.x, y: t.roadY, z: t.z }, 0)).toBe(false);
      }
    }
    console.log(`hero route: most trees at once ${most}, slowest new circle ${slowest.toFixed(0)} ms, ${seen} trunks checked, nearest ${worst.toFixed(2)} m from a road edge`);
    expect(seen).toBeGreaterThan(1000);
    expect(worst).toBeGreaterThan(2);
    expect(most).toBeLessThan(MAX_TREES);
  }, 180_000);

  it('dense in the western hills, thin in the east, none in a city centre, by the sea or above the tree line', () => {
    const hills = { lat: 46.76, lon: -121.96 }, yakima = { lat: 46.6, lon: -120.5 };
    expect(forestDensity(hills, 600, 800, 0.2)).toBeGreaterThan(0.8);
    expect(forestDensity(yakima, 600, 800, 0.9)).toBeLessThan(0.15);
    expect(forestDensity(hills, 600, 5000, 0.9)).toBe(0);
    expect(forestDensity(hills, 1, 100, 0.9)).toBe(0);
    expect(forestDensity(hills, TREE_LINE_M, 100, 0.9)).toBe(0);
    const counts = [at(46.757, -121.96), at(46.6, -120.5), at(47.6062, -122.334)].map((p) => finder().near(p, 300).length);
    expect(counts[0]).toBeGreaterThan(5 * counts[1]);
    expect(counts[2]).toBeLessThan(20);
  });
});

describe('tree layer', () => {
  const tree = (x: number, kind: Tree['kind']): Tree => ({ kind, x, z: 0, roadY: 5, height: 20, radius: 3, turn: 1, shade: 0.5 });
  it('one draw call per kind; keeps the nearest when there are too many; moves only after 40 m', () => {
    let asked = 0;
    const many = Array.from({ length: MAX_TREES + 500 }, (_, i) => tree(i * 0.1, i % 2 ? 'fir' : 'cedar'));
    const layer = createTreeLayer({ near: () => { asked++; return many.slice(); } }, () => 4.5);
    layer.update({ x: 0, y: 5, z: 0 });
    expect(layer.group.children.length).toBe(2);
    expect(layer.count()).toBe(MAX_TREES);
    const meshes = layer.group.children as InstancedMesh[];
    expect(meshes.reduce((n, m) => n + m.count, 0)).toBe(MAX_TREES);
    const e = meshes[0].instanceMatrix.array;
    expect(e[13]).toBeCloseTo(-0.5, 5); // ground height, relative to the focus
    layer.update({ x: 39, y: 5, z: 0 });
    expect(asked).toBe(1);
    layer.update({ x: 41, y: 5, z: 0 });
    layer.update({ x: 41, y: 5, z: 0 }, true);
    expect(asked).toBe(3);
    layer.dispose();
  });
});
