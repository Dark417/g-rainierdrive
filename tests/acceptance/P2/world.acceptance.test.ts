// P2 acceptance: the city road world has real heights and separate levels (Design Doc 2.4 D1-D3, section 7;
// Requirements F2.5, F5.5). Headless, no network, no data/cache. Locked for implementers.
import { describe, expect, it } from 'vitest';
import { TELEPORTS, cityWorld, roadWorld } from '../../../src/games/rainier-drive';
import { findCrossings, heightNear } from './crossings';

describe('city world: heights from data/loop-heights.json', () => {
  it('known places sit at their real elevation', () => {
    const { enu, graph } = cityWorld();
    const at = (lat: number, lon: number) => { const p = enu.toLocal({ lat, lon }); return heightNear(graph, p.x, p.z); };
    // USGS point query, 2026-12-10: Space Needle 41.6 m, SeaTac arrivals 114.2 m, I-5 at Boeing Field 25.2 m, Alaskan Way 4.9 m.
    const needle = at(TELEPORTS.spaceNeedle.lat, TELEPORTS.spaceNeedle.lon);
    expect(needle).toBeGreaterThan(25); expect(needle).toBeLessThan(60);
    const seatac = at(TELEPORTS.seatac.lat, TELEPORTS.seatac.lon);
    expect(seatac).toBeGreaterThan(95); expect(seatac).toBeLessThan(140);
    const i5 = at(TELEPORTS.i5.lat, TELEPORTS.i5.lon);
    expect(i5).toBeGreaterThan(5); expect(i5).toBeLessThan(50);
    const waterfront = at(47.6032, -122.3376);
    expect(waterfront).toBeGreaterThan(-3); expect(waterfront).toBeLessThan(20);
  });

  it('every edge is dense, finite and never steeper than 15 percent', () => {
    const { graph } = cityWorld();
    let steep = 0;
    let segments = 0;
    for (const e of graph.edges) {
      expect(Number.isInteger(e.layer), `edge ${e.id} layer`).toBe(true);
      for (let i = 0; i < e.points.length; i++) {
        const p = e.points[i];
        expect(Number.isFinite(p.x + p.y + p.z), `edge ${e.id} point ${i}`).toBe(true);
        if (i === 0) continue;
        const q = e.points[i - 1];
        const run = Math.hypot(p.x - q.x, p.z - q.z);
        expect(run, `edge ${e.id} segment ${i} is ${run.toFixed(1)} m long`).toBeLessThanOrEqual(21);
        segments++;
        if (run > 1 && Math.abs(p.y - q.y) / run > 0.15) steep++;
      }
    }
    expect(segments).toBeGreaterThan(20_000);
    expect(steep, 'segments steeper than 15 percent').toBe(0);
  });

  it('edges that meet at a node agree on its height', () => {
    const { graph } = cityWorld();
    for (const e of graph.edges) {
      const a = graph.nodes.get(e.from)!.pos, b = graph.nodes.get(e.to)!.pos;
      expect(Math.abs(e.points[0].y - a.y), `edge ${e.id} start`).toBeLessThan(0.02);
      expect(Math.abs(e.points[e.points.length - 1].y - b.y), `edge ${e.id} end`).toBeLessThan(0.02);
    }
  });

  it('the flat P1 world is untouched: every point of roadWorld() has y = 0', () => {
    const { graph } = roadWorld();
    for (const e of graph.edges) for (const p of e.points) expect(p.y).toBe(0);
  });
});

describe('city world: grade-separated crossings (D1, D2)', () => {
  it('finds the crossings, and the upper road clears the lower one by at least 5 m everywhere', () => {
    const { graph } = cityWorld();
    const xs = findCrossings(graph);
    expect(xs.length).toBeGreaterThan(300);
    const low = xs.filter((c) => c.upperY - c.lowerY < 5);
    expect(low.map((c) => `${c.upper.ref || c.upper.name || c.upper.id} over ${c.lower.ref || c.lower.name || c.lower.id}: ${(c.upperY - c.lowerY).toFixed(1)} m`)).toEqual([]);
  });

  it('at a crossing each level contains its own road, and the lower level does not open into the bridge above', () => {
    const { graph, corridor } = cityWorld();
    const xs = findCrossings(graph);
    // plan-view test against the polygons of one layer
    const inLayer = (layer: number, x: number, z: number): boolean => {
      let inside = false;
      corridor.polygons.forEach((poly, k) => {
        if (corridor.polygonLayer[k] !== layer) return;
        let hit = false;
        for (const ring of poly) {
          for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const a = ring[i], b = ring[j];
            if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
          }
        }
        if (hit) inside = true;
      });
      return inside;
    };
    let checked = 0;
    for (const c of xs) {
      expect(corridor.contains({ x: c.x, y: c.lowerY + 0.8, z: c.z }), `lower road at crossing of ${c.upper.id}/${c.lower.id}`).toBe(true);
      expect(corridor.contains({ x: c.x, y: c.upperY + 0.8, z: c.z }), `upper road at crossing of ${c.upper.id}/${c.lower.id}`).toBe(true);
      // a point on the upper road's centre line, just past the side of the lower road
      const a = c.upper.points[c.upperSeg], b = c.upper.points[c.upperSeg + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const off = c.lower.width / 2 + 3;
      for (const dir of [-1, 1]) {
        const x = c.x + ((b.x - a.x) / len) * off * dir, z = c.z + ((b.z - a.z) / len) * off * dir;
        if (inLayer(c.lower.layer, x, z)) continue; // another road of the lower level is there
        if (!inLayer(c.upper.layer, x, z)) continue;
        expect(corridor.contains({ x, y: c.lowerY + 0.8, z }), `beside ${c.lower.id}, under ${c.upper.id}, at the lower height`).toBe(false);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('surfaceHeight answers for the level nearest the asked height', () => {
    const { graph, corridor } = cityWorld();
    const xs = findCrossings(graph).slice(0, 50);
    for (const c of xs) {
      const lo = corridor.surfaceHeight({ x: c.x, y: c.lowerY + 0.8, z: c.z });
      const hi = corridor.surfaceHeight({ x: c.x, y: c.upperY + 0.8, z: c.z });
      expect(lo).not.toBeNull(); expect(hi).not.toBeNull();
      expect(Math.abs(lo! - c.lowerY)).toBeLessThan(0.6);
      expect(Math.abs(hi! - c.upperY)).toBeLessThan(0.6);
    }
  });
});
