// Review PR26 round 3 finding 1: the paint layer and the parked cars must not walk the whole road graph when the city
// scene starts (24,997 edges today, WA + OR); the junction trims are worked out for the 200 m cells in use.
import { describe, expect, it } from 'vitest';
import { createRoadPaintLayer, junctionTrims, junctionTrimsNear } from '../../src/engine/scenery';
import { createParkedCarFinder } from '../../src/engine/traffic';
import type { RoadGraph } from '../../src/engine/world';
import { TELEPORTS, cityWorld } from '../../src/games/rainier-drive';

/** The graph, counting how often something asks for the list of all its edges. */
function counted(graph: RoadGraph): { graph: RoadGraph; walks: () => number } {
  let walks = 0;
  return {
    graph: new Proxy(graph, { get: (g, k, r) => (k === 'edges' && walks++, Reflect.get(g, k, r)) }),
    walks: () => walks,
  };
}

describe('junction trims at scene start (review PR26 round 3 finding 1)', () => {
  it('making the paint layer and the parked car finder reads no list of all edges; drawing one place neither', () => {
    const world = cityWorld();
    const c = counted(world.graph);
    const layer = createRoadPaintLayer(c.graph, 400, () => true);
    const finder = createParkedCarFinder(c.graph);
    expect(c.walks()).toBe(0);
    const p = world.enu.toLocal(TELEPORTS.spaceNeedle);
    layer.update(p);
    expect(layer.count().white).toBeGreaterThan(0);
    expect(finder.near(p, 500).length).toBeGreaterThan(50);
    expect(c.walks()).toBe(0);
  }, 120_000);

  it('per cell the trims are those of the walk over the whole graph, for every node of WA + OR', () => {
    const { graph } = cityWorld();
    const all = junctionTrims(graph), near = junctionTrimsNear(graph);
    expect(all.size).toBeGreaterThan(5000);
    let differ = 0;
    for (const n of graph.nodes.keys()) if (near.get(n) !== all.get(n) || near.has(n) !== all.has(n)) differ++;
    expect(differ).toBe(0);
    expect(near.has(-1)).toBe(false); // no such node
  }, 120_000);
});
