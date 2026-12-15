// P10-F3-T2: street lights stand beside town streets, never on a road, and not along country roads; rain follows the camera.
import { describe, expect, it } from 'vitest';
import type { InstancedMesh } from 'three';
import { createRain } from '../../src/engine/render/rain';
import { createLampFinder, createStreetLampLayer, type LampFinder } from '../../src/engine/scenery';
import { TELEPORTS, cityWorld } from '../../src/games/rainier-drive';

const { graph, corridor } = cityWorld();
const finder = createLampFinder(graph, (p) => corridor.surfaceHeight(p) !== null);
const at = (name: keyof typeof TELEPORTS) => corridor.nearestValidPose(graphPoint(name)).position;
const graphPoint = (name: keyof typeof TELEPORTS) => cityWorld().enu.toLocal(TELEPORTS[name]);

describe('street lights (P10-F3-T2)', () => {
  it('line downtown streets: near the player, on both sides, off the road, the head over the road', () => {
    const p = at('pikePlace');
    const lamps = finder.near(p, 260, 90);
    expect(lamps.length).toBeGreaterThan(20);
    for (const l of lamps) {
      expect(Math.hypot(l.foot.x - p.x, l.foot.z - p.z)).toBeLessThanOrEqual(260);
      expect(corridor.surfaceHeight(l.foot)).toBeNull();
      const { edge } = graph.nearestEdge(l.under);
      expect(['motorway', 'motorway_link', 'trunk', 'trunk_link']).not.toContain(edge.highway);
      expect(Math.hypot(l.along.x, l.along.y, l.along.z)).toBeCloseTo(1);
    }
    expect(lamps.filter((l) => corridor.surfaceHeight(l.under) !== null).length / lamps.length).toBeGreaterThan(0.95);
  });

  it('respects the cap, nearest first', () => {
    const p = at('spaceNeedle');
    const all = finder.near(p, 260, 1000);
    const few = finder.near(p, 260, 10);
    expect(all.length).toBeGreaterThan(10);
    expect(few).toEqual(all.slice(0, 10));
  });

  it('never walks the whole road network, and finds the same lamps (review P10 round 1 finding 7)', () => {
    // the first look at dusk used to test a box per edge of the state graph: 26 ms, more than a 60 fps frame
    const asked: number[] = [];
    const local = {
      get edges(): never { throw new Error('walked every edge'); },
      edgesNear: (...box: Parameters<typeof graph.edgesNear>) => {
        const found = graph.edgesNear(...box);
        asked.push(found.length);
        return found;
      },
    } as unknown as typeof graph;
    const p = at('pikePlace');
    expect(createLampFinder(local, (q) => corridor.surfaceHeight(q) !== null).near(p, 260, 90)).toEqual(finder.near(p, 260, 90));
    expect(asked.length).toBeLessThanOrEqual(9); // 400 m squares
    expect(asked.reduce((a, n) => a + n, 0)).toBeLessThan(graph.edges.length / 10);
  });

  it('a mountain road has none', () => {
    expect(finder.near(at('paradise'), 260, 90)).toEqual([]);
  });

  it('the layer does no work while hidden, and places as many lamps as were found once shown', () => {
    let calls = 0;
    const counting: LampFinder = { near: (...a) => (calls++, finder.near(...a)) };
    const layer = createStreetLampLayer(counting);
    const p = at('pikePlace');
    layer.group.visible = false;
    layer.update(p);
    expect(calls).toBe(0);
    layer.group.visible = true;
    layer.update(p);
    const n = finder.near(p, 260, 90).length;
    for (const part of ['post', 'arm', 'head', 'pool']) expect((layer.group.getObjectByName(part) as InstancedMesh).count, part).toBe(n);
    // the light patch faces up (a mirrored matrix would be culled)
    expect((layer.group.getObjectByName('pool') as InstancedMesh).instanceMatrix.array[5]).toBeGreaterThan(0.9);
    const m = (layer.group.getObjectByName('pool') as InstancedMesh).instanceMatrix.array;
    const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
    expect(det).toBeCloseTo(1, 3);
    layer.dispose();
  });
});

describe('rain', () => {
  it('stands still over the ground sideways, falls, and always surrounds the camera', () => {
    const rain = createRain(() => 0.5);
    const o = rain.object3d;
    o.visible = true;
    for (let i = 0; i < 400; i++) {
      const camera = { x: i * 0.9 - 100, y: 5 + Math.sin(i), z: -i * 0.5 };
      const before = o.position.y;
      rain.update(1 / 30, camera);
      for (const a of ['x', 'z'] as const) {
        expect(Number.isInteger(o.position[a] / 16)).toBe(true); // whole tiles only: no drop slides sideways
        expect(camera[a] - o.position[a]).toBeGreaterThanOrEqual(0);
        expect(camera[a] - o.position[a]).toBeLessThan(16);
      }
      expect(camera.y - o.position.y).toBeGreaterThanOrEqual(-1e-6);
      expect(camera.y - o.position.y).toBeLessThan(14 + 1e-6);
      if (i > 0) expect(((((o.position.y - before + 11 / 30) % 14) + 14 + 1e-6) % 14)).toBeLessThan(1e-3); // 11 m/s down, modulo the pattern
    }
  });
});
