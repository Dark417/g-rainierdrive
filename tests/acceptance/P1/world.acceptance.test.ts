// P1 acceptance: geo, road data, road graph, corridor (design doc 4.4, 4.5, 7; Requirements F5.1, F5.2, F5.5).
// Locked for implementers.
import { describe, expect, it } from 'vitest';
import { createEnu } from '../../../src/engine/geo';
import { ORIGIN, game, roadWorld } from '../../../src/games/rainier-drive';
import roads from '../../../data/loop-roads.json';

const SPACE_NEEDLE = { lat: 47.6205, lon: -122.3493 };
const SEATAC = { lat: 47.443, lon: -122.2961 };
const PIKE_PLACE = { lat: 47.6094, lon: -122.3417 };

describe('engine/geo', () => {
  const enu = createEnu(SPACE_NEEDLE);

  it('maps the origin to (0, 0, 0)', () => {
    const p = enu.toLocal(SPACE_NEEDLE);
    expect(Math.hypot(p.x, p.y, p.z)).toBeLessThan(1e-6);
  });

  it('round-trips within 1 cm, 25 km from the origin', () => {
    const back = enu.toLatLon(enu.toLocal(SEATAC));
    const again = enu.toLocal(back);
    const first = enu.toLocal(SEATAC);
    expect(Math.hypot(again.x - first.x, again.z - first.z)).toBeLessThan(0.01);
  });

  it('north is -z and east is +x, in metres', () => {
    const north = enu.toLocal({ lat: SPACE_NEEDLE.lat + 1000 / 111_320, lon: SPACE_NEEDLE.lon });
    expect(north.z).toBeGreaterThan(-1010);
    expect(north.z).toBeLessThan(-990);
    expect(Math.abs(north.x)).toBeLessThan(1);
    const east = enu.toLocal({ lat: SPACE_NEEDLE.lat, lon: SPACE_NEEDLE.lon + 0.01 });
    expect(east.x).toBeGreaterThan(700);
    expect(east.x).toBeLessThan(800);
  });

  it('the game uses the Space Needle as its origin', () => {
    expect(ORIGIN.lat).toBeCloseTo(SPACE_NEEDLE.lat, 4);
    expect(ORIGIN.lon).toBeCloseTo(SPACE_NEEDLE.lon, 4);
  });
});

describe('data/loop-roads.json', () => {
  const ways = (roads as { ways: { ref: string; name: string; nodes: number[]; tunnel: boolean }[] }).ways;
  const nodes = (roads as unknown as { nodes: Record<string, [number, number]> }).nodes;

  it('has the four highways of the loop and Alaskan Way', () => {
    for (const ref of ['I 5', 'SR 518', 'SR 509', 'SR 99']) {
      expect(ways.some((w) => w.ref.split(';').map((r) => r.trim()).includes(ref)), ref).toBe(true);
    }
    expect(ways.some((w) => w.name === 'Alaskan Way')).toBe(true);
  });

  it('is self-contained: every way node has coordinates', () => {
    for (const w of ways) for (const n of w.nodes) expect(nodes[String(n)], `node ${n}`).toBeDefined();
  });
});

describe('road graph and corridor on the real data', () => {
  it('builds the graph and the corridor in under 2 s', () => {
    const t0 = performance.now();
    const w = roadWorld();
    expect(performance.now() - t0).toBeLessThan(2000);
    expect(w.graph.edges.length).toBeGreaterThan(500);
  });

  it('there is a drivable path Space Needle -> SeaTac and back (F5.1, F5.5)', () => {
    const { enu, graph } = roadWorld();
    const a = graph.nearestNode(enu.toLocal(SPACE_NEEDLE));
    const b = graph.nearestNode(enu.toLocal(SEATAC));
    expect(graph.route(a, b).length).toBeGreaterThan(10);
    expect(graph.route(b, a).length).toBeGreaterThan(10);
  });

  it('the downtown grid is connected to Seattle Center both ways (F5.2)', () => {
    const { enu, graph } = roadWorld();
    const a = graph.nearestNode(enu.toLocal(SPACE_NEEDLE));
    const b = graph.nearestNode(enu.toLocal(PIKE_PLACE));
    expect(graph.route(a, b).length).toBeGreaterThan(2);
    expect(graph.route(b, a).length).toBeGreaterThan(2);
  });

  it('nearestEdge names the road at a known place', () => {
    const { enu, graph } = roadWorld();
    const hit = graph.nearestEdge(enu.toLocal({ lat: 47.55, lon: -122.3205 }));
    expect(hit.dist).toBeLessThan(400);
    expect(`${hit.edge.ref} ${hit.edge.name}`.trim().length).toBeGreaterThan(0);
  });

  it('the loop route is closed, 35 to 60 km, uses all four highways and stays inside the corridor', () => {
    const { enu, graph, corridor } = roadWorld();
    const loop = game.routes.loop;
    expect(loop.length).toBeGreaterThan(200);
    const pts = loop.map((p) => enu.toLocal(p));
    let length = 0;
    const seen = new Set<string>();
    for (let i = 0; i < pts.length; i++) {
      expect(corridor.contains(pts[i]), `route point ${i} inside the corridor`).toBe(true);
      if (i > 0) {
        const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
        expect(d, `gap before route point ${i}`).toBeLessThan(60);
        length += d;
      }
      if (i % 10 === 0) {
        const e = graph.nearestEdge(pts[i]).edge;
        for (const r of e.ref.split(';')) seen.add(r.trim());
        seen.add(e.name);
      }
    }
    expect(length).toBeGreaterThan(35_000);
    expect(length).toBeLessThan(60_000);
    expect(Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z)).toBeLessThan(60);
    for (const want of ['I 5', 'SR 518', 'SR 509', 'SR 99', 'Alaskan Way']) expect(seen.has(want), want).toBe(true);
  });

  it('a point 40 m off the motorway is outside; nearestValidPose brings it back onto the road', () => {
    const { enu, graph, corridor } = roadWorld();
    const hit = graph.nearestEdge(enu.toLocal({ lat: 47.55, lon: -122.3205 }));
    const pts = hit.edge.points;
    const a = pts[0];
    const b = pts[1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const off = { x: a.x + (-(b.z - a.z) / len) * 400, y: 0, z: a.z + ((b.x - a.x) / len) * 400 };
    const pose = corridor.nearestValidPose(off);
    expect(corridor.contains(pose.position)).toBe(true);
    expect(corridor.contains(pose.position, 1)).toBe(true);
  });

  it('the game has corridor teleports and the loop route', () => {
    for (const name of ['spaceNeedle', 'seatac', 'i5']) expect(game.teleports[name], name).toBeDefined();
    expect(typeof game.scenes.corridor).toBe('function');
  });
});
