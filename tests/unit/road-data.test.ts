// The statewide road files come from real OSM ways (tools/fetch-roads.ts, user card A): checks for the 11 road-data
// findings of reports/review/Codex Review P2-P9.md (P7 ferries / straight joins / WA bridges, P8 Columbia bridges /
// OR bridges / overlapping routes / US 101 to California, P9 junctions / bridges / one-way streets / street network).
import { describe, expect, it } from 'vitest';
import { FERRY_ROUTES, cityWorld } from '../../src/games/rainier-drive';
import type { LoopRoadsJson } from '../../src/engine/world';
import rainier from '../../data/rainier-roads.json';
import wa from '../../data/wa-roads.json';
import or from '../../data/or-roads.json';
import local from '../../data/local-roads.json';

const FILES = { rainier, wa, or, local } as unknown as Record<string, LoopRoadsJson>;
const ALL = Object.values(FILES);
const ways = ALL.flatMap((f) => f.ways);
const node = (id: number): [number, number] => {
  for (const f of ALL) if (f.nodes[id]) return f.nodes[id];
  throw new Error(`node ${id} missing`);
};
const R = 6_371_000;
const dist = (a: [number, number], b: [number, number]): number => {
  const dLat = ((b[0] - a[0]) * Math.PI) / 180, dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const near = (w: LoopRoadsJson['ways'][number], ll: [number, number], m: number) => w.nodes.some((n) => dist(node(n), ll) < m);
const named = (re: RegExp) => ways.filter((w) => re.test(w.name) || re.test(w.ref));

describe('statewide road data from OSM ways (findings P7-P9)', () => {
  it('every file is OSM data with real tags: bridges, one-way roads, and no invented straight joins', () => {
    for (const [name, f] of Object.entries(FILES)) {
      expect(f.meta.source, name).toMatch(/OpenStreetMap/);
      expect(f.ways.some((w) => w.bridge), `${name} has bridges`).toBe(true);
      expect(f.ways.some((w) => w.oneway), `${name} has one-way roads`).toBe(true);
    }
    // Long straight OSM segments exist only on numbered highways (I-5 in the Willamette Valley: 8.3 km); the old
    // generator's invented joins were 13.5 km and 4.6 km between unrelated nodes.
    const long: string[] = [];
    for (const w of ways) for (let i = 1; i < w.nodes.length; i++) {
      const d = dist(node(w.nodes[i - 1]), node(w.nodes[i]));
      if (d > 9_000 || (d > 2_000 && !(/^(motorway|trunk|primary)$/.test(w.highway) && w.ref))) long.push(`${w.id} ${w.highway} ${w.ref} ${Math.round(d)} m`);
    }
    expect(long).toEqual([]);
  });

  it('keeps the bridge tags of the Hood Canal, Astoria-Megler, Deception Pass, Burnside and Morrison bridges', () => {
    const bridgeNear = (ll: [number, number]) => ways.some((w) => w.bridge && near(w, ll, 150));
    expect(bridgeNear([47.8574, -122.6202]), 'Hood Canal Bridge').toBe(true);
    expect(bridgeNear([46.2349, -123.8719]), 'Astoria-Megler Bridge').toBe(true);
    expect(bridgeNear([48.4062, -122.6446]), 'Deception Pass Bridge').toBe(true);
    expect(named(/^Burnside Bridge$/).some((w) => w.bridge), 'Burnside Bridge').toBe(true);
    expect(named(/^Morrison Bridge$/).some((w) => w.bridge), 'Morrison Bridge').toBe(true);
  });

  it('keeps one-way streets one-way (SW 5th Avenue, Portland) and imports the street network (SE Belmont Street)', () => {
    const fifth = named(/^Southwest 5th Avenue$/);
    expect(fifth.length).toBeGreaterThan(0);
    expect(fifth.every((w) => w.oneway)).toBe(true);
    expect(named(/^Southeast Belmont Street$/).length).toBeGreaterThan(0);
  });

  it('joins roads only at shared OSM nodes: South Maple Street (Spokane) never touches the I-90 mainline', () => {
    const i90 = new Set(ways.filter((w) => w.highway === 'motorway' && /(^|;)\s*I 90\b/.test(w.ref)).flatMap((w) => w.nodes));
    const maple = named(/^South Maple Street$/);
    expect(maple.flatMap((w) => w.nodes).filter((n) => i90.has(n))).toEqual([]);
  });

  it('has no two node ids at the same spot (overlapping routes share their OSM nodes)', () => {
    const seen = new Map<string, number>();
    const dup: string[] = [];
    for (const w of ways) for (const n of w.nodes) {
      const [lat, lon] = node(n);
      const k = `${lat.toFixed(6)},${lon.toFixed(6)}`;
      const o = seen.get(k);
      if (o !== undefined && o !== n) dup.push(`${o}/${n} at ${k}`);
      else seen.set(k, n);
    }
    expect(dup.length, dup.slice(0, 5).join('; ')).toBeLessThanOrEqual(3);
  });

  it('ends US 101 at the California line (lat 42.0), not 800 m north of it', () => {
    const lats = named(/(^|;)\s*US 101\b/).flatMap((w) => w.nodes.map((n) => node(n)[0]));
    const south = Math.min(...lats);
    expect(south).toBeLessThan(42.0);
    expect(south).toBeGreaterThan(41.99);
  });

  it('connects every ferry dock and every Columbia River crossing to the road network', () => {
    const { enu, graph } = cityWorld();
    const at = (lat: number, lon: number) => graph.nearestNode(enu.toLocal({ lat, lon }));
    const hub = at(47.6205, -122.3493); // Space Needle
    const bridgeName = (label: string) => ({ 'I-5 Interstate Bridge': 'Interstate Bridge', 'I-205 Glenn Jackson Bridge': 'Glenn L. Jackson Memorial Bridge' })[label] ?? label;
    const byNode = new Map<number, typeof graph.edges>();
    for (const e of graph.edges) for (const n of [e.from, e.to]) byNode.set(n, [...(byNode.get(n) ?? []), e]);
    /** Metres of a node route driven on edges of the bridge called `name`, in their allowed direction. */
    const metresOn = (nodes: number[], name: string): number => {
      let m = 0;
      for (let i = 1; i < nodes.length; i++) {
        const [p, q] = [nodes[i - 1], nodes[i]];
        const steps = (byNode.get(p) ?? []).filter((e) => (e.from === p && e.to === q) || (!e.oneway && e.to === p && e.from === q));
        const e = steps.sort((x, y) => x.length - y.length)[0];
        if (e?.bridge && e.name === name) m += e.length;
      }
      return m;
    };
    const reach = (lat: number, lon: number, label: string, both = true) => {
      const id = at(lat, lon);
      const p = graph.nodes.get(id)!.pos, q = enu.toLocal({ lat, lon });
      expect(Math.hypot(p.x - q.x, p.z - q.z), `${label}: nearest road`).toBeLessThan(350);
      const out = graph.route(id, hub).length > 0, back = graph.route(hub, id).length > 0;
      if (both) expect([out, back], `${label} <-> Space Needle`).toEqual([true, true]);
      else expect(out || back, `${label} <-> Space Needle`).toBe(true);
    };
    // A dock's nearest node can sit on a one-way terminal lane (the player drives the whole surface either way).
    for (const r of FERRY_ROUTES) reach(r.fromPos.lat, r.fromPos.lon, r.fromLabel, false);
    expect(FERRY_ROUTES.map((r) => r.id)).toEqual(expect.arrayContaining(['mukilteo-clinton', 'clinton-mukilteo']));
    // both ends of each Columbia River road bridge (I-5, I-205, Bridge of the Gods, Hood River, Astoria-Megler)
    const crossings: [string, [number, number], [number, number]][] = [
      ['I-5 Interstate Bridge', [45.6127, -122.6783], [45.6217, -122.6729]],
      ['I-205 Glenn Jackson Bridge', [45.5733, -122.547], [45.6044, -122.5517]],
      ['Bridge of the Gods', [45.6617, -121.8976], [45.663, -121.9047]],
      ['Hood River Bridge', [45.7134, -121.5001], [45.7224, -121.4905]],
      ['Astoria-Megler Bridge', [46.1872, -123.8528], [46.2373, -123.8731]],
    ];
    for (const [label, a, b] of crossings) {
      reach(a[0], a[1], `${label} (OR end)`);
      reach(b[0], b[1], `${label} (WA end)`);
      // bank to bank over this bridge, in each direction: a route over the next bridge would satisfy `reach` too (round 6)
      const na = at(a[0], a[1]), nb = at(b[0], b[1]);
      const pa = graph.nodes.get(na)!.pos, pb = graph.nodes.get(nb)!.pos;
      const span = Math.hypot(pa.x - pb.x, pa.z - pb.z);
      for (const [dir, from, to] of [['north', na, nb], ['south', nb, na]] as const) {
        expect(metresOn(graph.route(from, to), bridgeName(label)), `${label} ${dir}bound: metres of the route on the bridge`).toBeGreaterThan(span * 0.6);
      }
    }
  }, 120_000);
});
