// Review PR12 round 4 finding 3: `Array.every()` skips holes, so a sparse `visualSize` or `plan` passed the check.
import { describe, expect, it } from 'vitest';
import { createTrafficSystem, roadNetworkId } from '../../src/engine/traffic';
import type { RoadEdge, RoadGraph } from '../../src/engine/world';
import { checkVehicleSnapshot } from '../../src/engine/traffic/snapshot-check';

const car = () => ({
  id: 1, edgeId: 0, dir: 1, lane: 0, position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 0, color: 0,
  modelId: 'toyota-camry', body: 'sedan', visualSize: [1.8, 1.4, 4.8], s: 0, cruise: 10, offset: 0, blockedSec: 0,
  plan: [{ edgeId: 1, dir: 1 }, { edgeId: 0, dir: -1 }],
});
const snap = (c: object) => ({ rng: 1, nextId: 2, spawnCooldown: 0, cars: [c] });

describe('checkVehicleSnapshot', () => {
  it('accepts a full car', () => {
    expect(checkVehicleSnapshot(snap(car()), 2)).toBeNull();
  });

  it('refuses a sparse visualSize', () => {
    const vs: number[] = [1.8, 1.4, 4.8];
    delete vs[1];
    expect(checkVehicleSnapshot(snap({ ...car(), visualSize: vs }), 2)).toMatch(/visualSize/);
  });

  it('refuses a sparse plan', () => {
    const plan = [{ edgeId: 1, dir: 1 }, { edgeId: 0, dir: -1 }];
    delete (plan as unknown[])[0];
    expect(checkVehicleSnapshot(snap({ ...car(), plan }), 2)).toMatch(/plan/);
  });
});

describe('road network version (review PR12 round 6 finding 5)', () => {
  const graph = (over: { x?: number; y?: number; ids?: [number, number]; tags?: Partial<RoadEdge> } = {}): RoadGraph => ({
    edges: [0, 1].map((id) => ({
      id, from: (over.ids?.[0] ?? 12_000_000_001) + id, to: (over.ids?.[1] ?? 12_000_000_002) + id, length: 100, name: '', ref: '', highway: 'residential',
      lanes: 1, oneway: true, width: 5.5, bridge: false, tunnel: false, covered: false, layer: 0, ...over.tags,
      points: [{ x: 0, y: over.y ?? 0, z: id * 50 }, { x: over.x ?? 100, y: over.y ?? 0, z: id * 50 }],
    })),
  }) as unknown as RoadGraph;

  it('is stable for the same roads and changes with a shape, a node id past 2^32 and the edge order', () => {
    const id = roadNetworkId(graph());
    expect(roadNetworkId(graph())).toBe(id);
    expect(roadNetworkId(graph({ x: 100.5 }))).not.toBe(id);
    expect(roadNetworkId(graph({ ids: [12_000_000_001 - 2 ** 32, 12_000_000_002] }))).not.toBe(id);
    expect(roadNetworkId({ edges: [...graph().edges].reverse() })).not.toBe(id);
  });

  it('a recording is refused when only a height or a traffic-relevant tag changed (review P10 round 1 finding 5)', () => {
    const recorded = createTrafficSystem(graph()).snapshot!();
    const changes = [{ y: 8 }, { tags: { bridge: true } }, { tags: { tunnel: true } }, { tags: { covered: true } }, { tags: { highway: 'motorway' } }, { tags: { lanes: 2 } }, { tags: { layer: 1 } }];
    for (const c of changes) expect(createTrafficSystem(graph(c)).check!(recorded), JSON.stringify(c)).toMatch(/another road network/);
    expect(new Set(changes.map((c) => roadNetworkId(graph(c)))).size).toBe(changes.length);
  });

  it('a snapshot of another network with the same number of edges is refused', () => {
    const snap = createTrafficSystem(graph({ x: 120 })).snapshot!();
    const here = createTrafficSystem(graph());
    expect(here.check!(snap)).toMatch(/another road network/);
    expect(() => here.restore!(snap)).toThrow(/another road network/);
    expect(here.check!(here.snapshot!())).toBeNull();
  });
});
