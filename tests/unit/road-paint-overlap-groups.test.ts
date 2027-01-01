// Fix #26 round 8 finding 1: where crosswalks overlap in a chain A-B-C across a road square's edge, neighbouring squares
// must choose the same ones. Each square used to filter on its own, with candidates from 60 m around it only.
import { describe, expect, it } from 'vitest';
import { crossingAt, crossingsIn, quadsOverlap, type Crossing } from '../../src/engine/scenery';
import type { RoadEdge, RoadGraph } from '../../src/engine/world';

function edge(id: number, from: number, to: number, x0: number, x1: number, z: number): RoadEdge {
  return {
    id, from, to, points: [{ x: x0, y: 0, z }, { x: x1, y: 0, z }], length: Math.abs(x1 - x0),
    name: `street ${id}`, ref: '', highway: 'residential', lanes: 2, oneway: false, width: 8,
    bridge: false, tunnel: false, covered: false, layer: 0,
  };
}

describe('crosswalks that overlap in a chain across a square edge (Fix #26 round 8)', () => {
  // three streets almost on one line; only their first ends are junctions. The trims put the three bands side by side:
  // A at x -70.5 to -67.5, B at -69.5 to -66.5, C at -66.8 to -63.8: A overlaps B, B overlaps C, A does not overlap C.
  // A's node (x -100) is more than 60 m outside the square of C's node (x 10); B's node (x -50) is within 60 m of it.
  const edges = [edge(0, 1, 11, -100, 100, 0), edge(1, 2, 12, -50, -250, 0.5), edge(2, 3, 13, 10, -190, 1)];
  const nodes = new Map<number, { id: number; pos: { x: number; y: number; z: number } }>();
  for (const e of edges) {
    nodes.set(e.from, { id: e.from, pos: e.points[0] });
    nodes.set(e.to, { id: e.to, pos: e.points[1] });
  }
  const graph = { nodes, edges, edgesNear: () => edges } as unknown as RoadGraph;
  const trims = new Map([[1, 30], [2, 17], [3, 74.3]]);
  const town = (): boolean => true;

  it('the set-up is the chain of the finding', () => {
    const [a, b, c] = edges.map((e) => crossingAt(e, false, trims, town)!);
    expect(quadsOverlap(a.band, b.band)).toBe(true);
    expect(quadsOverlap(b.band, c.band)).toBe(true);
    expect(quadsOverlap(a.band, c.band)).toBe(false);
  });

  it('the two squares together keep A and C and drop B, whichever square a junction is in', () => {
    const all: Crossing[] = [...crossingsIn(graph, trims, town, -250, -250, 0, 250), ...crossingsIn(graph, trims, town, 0, -250, 250, 250)];
    expect(all.map((c) => c.node).sort((p, q) => p - q)).toEqual([1, 3]);
    // and the same with one square round all three
    expect(crossingsIn(graph, trims, town, -250, -250, 250, 250).map((c) => c.node).sort((p, q) => p - q)).toEqual([1, 3]);
  });
});
