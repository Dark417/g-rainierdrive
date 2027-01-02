// P13-F1-T1: road paint in the slice (500 m round the Space Needle): the cross-section rule, the lines between lanes,
// parking strips, and that no paint lies off its own road or inside a junction (P13 Plan F1, Tasks P13-F1-T1).
import { describe, expect, it } from 'vitest';
import { CROSSWALK_MIN_EDGE_M, LINE_M, PARKING_M, crossSection, crossingsIn, edgeStrips, junctionTrims, paintLines, paintMesh, quadsOverlap, stripsIn, type Crossing, type PaintQuad, type PaintStrip } from '../../src/engine/scenery';
import type { RoadEdge, RoadGraph } from '../../src/engine/world';
import { cityWorld } from '../../src/games/rainier-drive';
import { SIDEWALK, createCurbed } from '../../src/games/rainier-drive/sidewalk';

const SLICE_M = 500;

function sliceEdges(graph: RoadGraph): RoadEdge[] {
  return graph.edgesNear(-SLICE_M, -SLICE_M, SLICE_M, SLICE_M).filter((e) => e.points.some((p) => Math.hypot(p.x, p.z) < SLICE_M));
}

/** Plan distance from (x, z) to the edge's middle line. */
function toEdge(e: RoadEdge, x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < e.points.length; i++) {
    const a = e.points[i - 1], b = e.points[i];
    const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2)) : 0;
    best = Math.min(best, Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
  }
  return best;
}

describe('road paint (P13-F1-T1)', () => {
  it('John Street, 14 m and 4 lanes in the data: parking on both sides, one lane each way, a yellow line between them', () => {
    const { graph } = cityWorld();
    const john = sliceEdges(graph).filter((e) => e.name === 'John Street' && e.width === 14);
    expect(john.length).toBeGreaterThan(0);
    for (const e of john) {
      expect(crossSection(e)).toEqual({ parking: PARKING_M, drive: 14 - 2 * PARKING_M, forward: 1, backward: 1 });
      const lines = paintLines(crossSection(e));
      expect(lines.filter((l) => l.kind === 'centre')).toEqual([{ d: 0, color: 'yellow', dashed: false, kind: 'centre' }]);
      expect(lines.filter((l) => l.kind === 'parking').map((l) => l.d).sort()).toEqual([-(14 / 2 - PARKING_M), 14 / 2 - PARKING_M]);
    }
  }, 120_000);

  it('5 named streets of the slice: n driving lanes are painted with n - 1 lines between them', () => {
    const { graph } = cityWorld();
    const trims = junctionTrims(graph);
    const edges = sliceEdges(graph);
    // name, width, one-way; John Street is the parking street
    const cases: [string, number, boolean][] = [
      ['John Street', 14, false],
      ['Denny Way', 14, false],
      ['Broad Street', 17.5, false],
      ['Mercer Street', 14, true],
      ['2nd Avenue', 10.5, true],
    ];
    for (const [name, width, oneway] of cases) {
      const es = edges.filter((e) => e.name === name && e.width === width && e.oneway === oneway);
      expect(es.length, name).toBeGreaterThan(0);
      let painted = 0;
      for (const e of es) {
        const s = crossSection(e);
        const lanes = s.forward + s.backward;
        expect(lanes, name).toBeGreaterThan(1);
        const strips = edgeStrips(e, trims).filter((p) => p.line.kind !== 'parking');
        if (strips.length === 0) continue; // an edge shorter than its junction gaps carries no paint
        painted++;
        const offsets = new Set(strips.map((p) => p.line.d));
        expect(offsets.size, name).toBe(lanes - 1);
        expect(strips.filter((p) => p.line.color === 'yellow').length > 0, name).toBe(!oneway);
      }
      expect(painted, `${name}: painted edges`).toBeGreaterThan(0);
    }
  }, 120_000);

  it('no driving lane overlaps a parking strip, and every line lies inside its own road (every street of the slice)', () => {
    const { graph } = cityWorld();
    for (const e of sliceEdges(graph)) {
      const s = crossSection(e);
      expect(s.drive + 2 * s.parking, e.name).toBeCloseTo(e.width, 9);
      for (const l of paintLines(s)) {
        expect(Math.abs(l.d), `${e.name} ${l.kind}`).toBeLessThanOrEqual(s.drive / 2 + 1e-9);
        expect(Math.abs(l.d) + LINE_M / 2, `${e.name} ${l.kind}`).toBeLessThan(e.width / 2);
      }
    }
  }, 120_000);

  it('no point of a strip lies off its own road or inside a junction (every strip of the slice)', () => {
    const { graph } = cityWorld();
    const trims = junctionTrims(graph);
    const byId = new Map(graph.edges.map((e) => [e.id, e]));
    const strips: PaintStrip[] = [];
    for (let x = -SLICE_M; x < SLICE_M; x += 250) for (let z = -SLICE_M; z < SLICE_M; z += 250) strips.push(...stripsIn(graph, trims, x, z, x + 250, z + 250));
    expect(strips.length).toBeGreaterThan(500);
    // junctions of the slice: node, and the widest half width of the streets that meet there
    const junctions: { x: number; z: number; r: number }[] = [];
    for (const [id, gap] of trims) {
      const n = graph.nodes.get(id)!.pos;
      if (Math.hypot(n.x, n.z) < SLICE_M + 100) junctions.push({ x: n.x, z: n.z, r: gap - 1 });
    }
    for (const s of strips) {
      const e = byId.get(s.edge)!;
      const { positions } = paintMesh([s]);
      for (let k = 0; k < 4; k++) {
        const x = positions[k * 3], z = positions[k * 3 + 2];
        expect(toEdge(e, x, z), `${e.name} (edge ${e.id}) off its road`).toBeLessThan(e.width / 2);
        for (const j of junctions) {
          // a junction of its own edge's ends: the paint stops before it
          if (Math.hypot(j.x - e.points[0].x, j.z - e.points[0].z) > 0.01 && Math.hypot(j.x - e.points[e.points.length - 1].x, j.z - e.points[e.points.length - 1].z) > 0.01) continue;
          expect(Math.hypot(x - j.x, z - j.z), `${e.name} (edge ${e.id}) in a junction`).toBeGreaterThan(j.r);
        }
      }
    }
  }, 120_000);

  it('a strip belongs to one square only, and paint changes nothing of the corridor', () => {
    const { graph, corridor } = cityWorld();
    const trims = junctionTrims(graph);
    const before = JSON.stringify(graph.edges.slice(0, 2000).map((e) => e.points));
    const region = corridor.region!(0, 0)!;
    const surface = Array.from(region.positions), boxes = JSON.stringify(region.boxes);
    const a = stripsIn(graph, trims, -500, -500, 0, 0).length + stripsIn(graph, trims, 0, -500, 500, 0).length;
    const both = stripsIn(graph, trims, -500, -500, 500, 0).length;
    expect(a).toBe(both);
    expect(JSON.stringify(graph.edges.slice(0, 2000).map((e) => e.points))).toBe(before);
    const again = corridor.region!(0, 0)!;
    expect(Array.from(again.positions)).toEqual(surface);
    expect(JSON.stringify(again.boxes)).toBe(boxes);
  }, 120_000);

  it('the mesh faces up and lies PAINT_LIFT above the middle line', () => {
    const s: PaintStrip = { edge: 0, line: { d: 0, color: 'yellow', dashed: false, kind: 'centre' }, ax: 0, ay: 10, az: 0, bx: 0, by: 10, bz: -10 };
    const { positions: p, indices: i } = paintMesh([s]);
    const v = (k: number) => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]];
    const [a, b, c] = [v(i[0]), v(i[1]), v(i[2])];
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    expect(ny).toBeGreaterThan(0);
    expect(p[1]).toBeCloseTo(10.05, 5);
  });

  it('crosswalks and stop lines (P13-F1-T2): only in towns, at junctions of 3 or more streets, on street ends over 25 m; none overlap, none in a junction, no lane paint on them', () => {
    const { graph, enu } = cityWorld();
    const curbed = createCurbed(graph, enu);
    const town = (e: RoadEdge): boolean => curbed(e) && !SIDEWALK.hard!(e);
    const trims = junctionTrims(graph);
    const byId = new Map(graph.edges.map((e) => [e.id, e]));
    const crossings: Crossing[] = [];
    const strips: PaintStrip[] = [];
    for (let x = -SLICE_M; x < SLICE_M; x += 250) {
      for (let z = -SLICE_M; z < SLICE_M; z += 250) {
        crossings.push(...crossingsIn(graph, trims, town, x, z, x + 250, z + 250));
        strips.push(...stripsIn(graph, trims, x, z, x + 250, z + 250, town));
      }
    }
    expect(crossings.length).toBeGreaterThan(20);
    for (const c of crossings) {
      const e = byId.get(c.edge)!;
      expect(trims.has(c.node), 'at a junction').toBe(true);
      expect(e.length, 'street end long enough').toBeGreaterThan(CROSSWALK_MIN_EDGE_M);
      expect(town(e), 'in a town').toBe(true);
      const n = graph.nodes.get(c.node)!.pos, r = trims.get(c.node)! - 1;
      for (const q of [c.band, ...c.bars, ...(c.stop ? [c.stop] : [])]) {
        for (let k = 0; k < 4; k++) {
          expect(Math.hypot(q.x[k] - n.x, q.z[k] - n.z), `${e.name}: in the junction`).toBeGreaterThan(r);
          expect(toEdge(e, q.x[k], q.z[k]), `${e.name}: off its road`).toBeLessThan(e.width / 2);
        }
      }
    }
    for (let i = 0; i < crossings.length; i++) {
      for (let j = i + 1; j < crossings.length; j++) expect(quadsOverlap(crossings[i].band, crossings[j].band), `crosswalks of edges ${crossings[i].edge} and ${crossings[j].edge} overlap`).toBe(false);
    }
    // lane paint of the same street stops behind the stop line
    const stripQuad = (s: PaintStrip): PaintQuad => {
      const { positions: p } = paintMesh([s]);
      return { x: [p[0], p[3], p[6], p[9]], y: [0, 0, 0, 0], z: [p[2], p[5], p[8], p[11]] };
    };
    for (const c of crossings) {
      for (const s of strips) if (s.edge === c.edge) expect(quadsOverlap(stripQuad(s), c.band), `${byId.get(c.edge)!.name}: a line on its crosswalk`).toBe(false);
    }
  }, 120_000);
});
