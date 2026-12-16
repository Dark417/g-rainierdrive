// P12-F4-T1: the forest seen from the air: the same trees every time, none on a road, none on rock or above the tree line.
import { describe, expect, it } from 'vitest';
import type { Object3D } from 'three';
import { createTreeLayer, createWideForestFinder, MAX_TREES, ROAD_CLEAR_M } from '../../src/engine/scenery';
import { LAUNCHES, TELEPORTS, cityWorld } from '../../src/games/rainier-drive';
import { forest, TREE_LINE_M } from '../../src/games/rainier-drive/forest';
import { muirHeights } from '../../tools/playtest/muir-heights';

const { enu, graph } = cityWorld();
const rule = forest((p) => enu.toLatLon(p), () => false);
const muir = muirHeights(enu);
const finder = (groundAt: (x: number, z: number) => number | null) => createWideForestFinder(graph, { groundAt, density: rule.density, cedars: rule.cedars });
const tiger = enu.toLocal(LAUNCHES.find((l) => l.id === 'tigerMountain')!.at);

describe('forest from above (P12-F4-T1)', () => {
  it('the same place grows the same trees, whatever was looked at before', () => {
    const a = finder(() => 600), b = finder(() => 600);
    b.near({ x: tiger.x + 3000, z: tiger.z }, 1500);
    const key = (t: object): string => JSON.stringify(t);
    const one = a.near(tiger, 800).map(key).sort();
    expect(one.length).toBeGreaterThan(1000);
    expect(b.near(tiger, 800).map(key).sort()).toEqual(one);
  });

  it('none within 6 m of a road, with many roads around', () => {
    const p = enu.toLocal(TELEPORTS.paradise);
    const spots = [p, { x: tiger.x + 2500, y: 0, z: tiger.z - 2500 }]; // Issaquah
    let checked = 0;
    for (const at of spots) {
      const trees = finder(() => 600).near(at, 1500);
      for (let i = 0; i < trees.length; i += 5) {
        const t = trees[i];
        const { edge, dist } = graph.nearestEdge({ x: t.x, y: 600, z: t.z }, { planar: true });
        if (edge.tunnel) continue;
        if (dist < 60) checked++;
        expect(dist).toBeGreaterThanOrEqual(edge.width / 2 + ROAD_CLEAR_M - 1e-6);
      }
    }
    expect(checked).toBeGreaterThan(50);
  }, 60_000);

  it('at Rainier: trees in the valleys, none above the tree line, none on rock, none where the land is not known', () => {
    const start = enu.toLocal(LAUNCHES[0].at);
    expect(finder(muir).near(start, 1500)).toEqual([]); // Camp Muir, 3,077 m
    const low = { x: start.x + 3500, z: start.z + 9000 };
    const trees = finder(muir).near(low, 1500);
    expect(trees.length).toBeGreaterThan(2000);
    for (const t of trees) {
      expect(t.roadY).toBeLessThan(TREE_LINE_M);
      expect(t.roadY).toBe(muir(t.x, t.z));
    }
    expect(finder((x) => x * 1.5).near({ x: 400, z: 0 }, 300)).toEqual([]); // steeper than 50 degrees
    expect(finder(() => null).near(low, 1500)).toEqual([]);
  });

  it('at most 20,000 trees in 2 draw calls, and one placing costs less than a tenth of a second', () => {
    const groundAt = () => 800;
    const f = createWideForestFinder(graph, { groundAt, density: () => 1 }); // the worst case: every place holds a tree
    const layer = createTreeLayer(f, groundAt, 1500, 120);
    layer.update(tiger);
    expect(layer.count()).toBeGreaterThan(15_000);
    expect(layer.count()).toBeLessThanOrEqual(MAX_TREES);
    expect((layer.group.children as Object3D[]).length).toBeLessThanOrEqual(5);
    const times: number[] = [];
    for (let i = 1; i <= 8; i++) {
      const t0 = performance.now();
      layer.update({ ...tiger, x: tiger.x + i * 125 });
      times.push(performance.now() - t0);
    }
    console.log(`placing ${layer.count()} trees after 125 m of flight: ${times.map((t) => t.toFixed(0)).join(', ')} ms`);
    expect(times.sort((a, b) => a - b)[4]).toBeLessThan(100);
    layer.dispose();
  });
});
