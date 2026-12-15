// P10-F1-T1 (tool): which OSM ways become off-road areas. The data file itself is checked by areas-data.test.ts once it exists.
import { describe, expect, it } from 'vitest';
import { areasJson, VIEWPOINTS, areaM2, distanceM, isSimple, readAreaWays, selectAreas, type ClosedWay } from '../../tools/lib/area-select';

const M = 1 / 111_200; // degrees of latitude per metre
/** A closed rectangle, `w` by `h` metres, with its south-west corner there. */
const rect = (lat: number, lon: number, w: number, h: number): [number, number][] => {
  const e = (w * M) / Math.cos((lat * Math.PI) / 180);
  return [[lat, lon], [lat, lon + e], [lat + h * M, lon + e], [lat + h * M, lon], [lat, lon]];
};
const ZONES: Record<string, [number, number, number, number]> = { downtown: [47.6, -122.34, 47.61, -122.33] };
const spot = VIEWPOINTS[0];
const way = (id: number, tags: Record<string, string>, ring: [number, number][]): ClosedWay => ({ id, tags, ring });
const atSpots = VIEWPOINTS.map((v, i) => way(900 + i, { amenity: 'parking' }, rect(v.lat + 50 * M, v.lon, 40, 40)));

describe('area geometry', () => {
  it('measures area and distance in metres', () => {
    expect(areaM2(rect(47.6, -122.33, 50, 20).slice(0, 4))).toBeGreaterThan(990);
    expect(areaM2(rect(47.6, -122.33, 50, 20).slice(0, 4))).toBeLessThan(1010);
    const r = rect(47.6, -122.33, 50, 50);
    expect(distanceM(r, 47.6 + 25 * M, -122.33 + 0.0002)).toBe(0);
    expect(Math.abs(distanceM(r, 47.6 - 30 * M, -122.33 + 0.0002) - 30)).toBeLessThan(0.5);
  });
  it('tells a simple ring from a crossing or touching one', () => {
    expect(isSimple([[0, 0], [0, 1], [1, 1], [1, 0]])).toBe(true);
    expect(isSimple([[0, 0], [1, 1], [0, 1], [1, 0]])).toBe(false); // bow tie
    expect(isSimple([[0, 0], [0, 2], [1, 1], [2, 2], [2, 0], [0, 1]])).toBe(false); // crosses the first edge
    expect(isSimple([[0, 0], [1, 1]])).toBe(false);
  });
});

describe('readAreaWays', () => {
  it('keeps a candidate near a viewpoint whose far corners lie outside the box, with its whole ring (review PR15 round 2 finding 4)', () => {
    const NEAR = 0.006; // degrees, as tools/fetch-areas.ts
    const box = (v: { lat: number; lon: number }): [number, number, number, number] => [v.lat - NEAR, v.lon - NEAR, v.lat + NEAR, v.lon + NEAR];
    const ways = [
      way(1, { amenity: 'parking' }, rect(spot.lat + 223 * M, spot.lon, 40, 600)), // its near edge 223 m away, its far one outside the box
      way(2, { amenity: 'parking' }, rect(spot.lat + 900 * M, spot.lon, 40, 40)), // wholly outside
      way(3, { building: 'yes' }, rect(spot.lat + 50 * M, spot.lon, 40, 40)),
      ...atSpots.slice(1),
    ];
    // one extract: nodes first, then ways, as in the file; node id = 10 * way id + corner
    const scan = (h: { node?(id: number, lat: number, lon: number): void; way?(id: number, refs: () => number[], tag: (k: string) => string | undefined): void }): void => {
      for (const w of ways) w.ring.slice(0, 4).forEach(([lat, lon], k) => h.node?.(w.id * 10 + k, lat, lon));
      for (const w of ways) h.way?.(w.id, () => [0, 1, 2, 3, 0].map((k) => w.id * 10 + k), (k) => w.tags[k]);
    };
    const got = readAreaWays([scan], VIEWPOINTS.map(box));
    expect(got.map((w) => w.id)).toEqual([1, 901, 902]);
    expect(got[0].ring).toEqual(ways[0].ring);
    expect(selectAreas(got, {}).find((a) => a.name === spot.name)!.id).toBe(1);
  });
});

describe('selectAreas (card C2 = B)', () => {
  it('takes surface parking lots and squares that lie wholly in a fine zone', () => {
    const got = selectAreas([
      ...atSpots,
      way(1, { amenity: 'parking', name: 'Lot A' }, rect(47.605, -122.335, 40, 30)),
      way(2, { place: 'square' }, rect(47.606, -122.335, 40, 30)),
      way(3, { amenity: 'parking', parking: 'multi-storey' }, rect(47.607, -122.335, 40, 30)),
      way(4, { amenity: 'parking', parking: 'underground' }, rect(47.6075, -122.335, 40, 30)),
      way(5, { amenity: 'parking', layer: '-1' }, rect(47.6078, -122.335, 40, 30)),
      way(6, { amenity: 'parking' }, rect(47.608, -122.335, 10, 10)), // 100 m2
      way(7, { amenity: 'parking' }, rect(47.62, -122.335, 40, 30)), // outside
      way(8, { amenity: 'parking' }, rect(47.6099, -122.335, 40, 60)), // across the border
      way(9, { building: 'yes' }, rect(47.605, -122.337, 40, 30)),
    ], ZONES).filter((a) => a.zone === 'downtown');
    expect(got.map((a) => [a.id, a.name, a.kind])).toEqual([[1, 'Lot A', 'parking'], [2, 'Square 2', 'square']]);
    for (const a of got) {
      expect(a.ring).toHaveLength(4); // open ring
      expect(isSimple(a.ring)).toBe(true);
    }
  });

  it('drops corners on a straight line, keeps real ones', () => {
    const [a, b, c, d] = rect(47.605, -122.335, 60, 30);
    const ring: [number, number][] = [a, [a[0], (a[1] + b[1]) / 2], b, c, d, a];
    expect(selectAreas([...atSpots, way(1, { amenity: 'parking' }, ring)], ZONES).find((x) => x.id === 1)!.ring).toHaveLength(4);
  });

  it('gives every viewpoint one area: the way of its name first, else the nearest, never farther than 300 m', () => {
    const others = atSpots.slice(1);
    const pick = (ways: ClosedWay[]) => selectAreas([...others, ...ways], {}).find((a) => a.name === spot.name)!.id;
    const near = way(10, { amenity: 'parking' }, rect(spot.lat + 20 * M, spot.lon, 40, 40));
    const far = way(11, { amenity: 'parking' }, rect(spot.lat + 200 * M, spot.lon, 40, 40));
    const named = way(12, { leisure: 'park', name: spot.name }, rect(spot.lat + 100 * M, spot.lon, 40, 40));
    expect(pick([far, near])).toBe(10);
    expect(pick([far, near, named])).toBe(12);
    const gone = way(13, { amenity: 'parking' }, rect(spot.lat + 320 * M, spot.lon, 40, 40));
    expect(() => selectAreas([...others, gone], {})).toThrow(`no area within 300 m of: ${spot.name}`);
  });

  it('an area that is both a viewpoint and in a zone is listed once, and the order does not depend on the input', () => {
    const zones = { z: [spot.lat - 0.01, spot.lon - 0.01, spot.lat + 0.01, spot.lon + 0.01] as [number, number, number, number] };
    const a = selectAreas(atSpots, zones);
    expect(a.filter((x) => x.id === 900)).toHaveLength(1);
    expect(selectAreas([...atSpots].reverse(), zones)).toEqual(a);
  });

  it('the size limit counts the bytes written, not the characters (review P10 round 1 finding 8)', () => {
    const areas = selectAreas([...atSpots, way(1, { amenity: 'parking', name: '停车场 Ñ' }, rect(47.605, -122.335, 60, 30))], ZONES);
    const text = areasJson(areas, 500_000);
    expect((JSON.parse(text) as { areas: unknown }).areas).toEqual(areas);
    const bytes = new TextEncoder().encode(text).length;
    expect(bytes).toBeGreaterThan(text.length);
    expect(() => areasJson(areas, bytes - 1)).toThrow(`would be ${bytes} bytes`);
    expect(areasJson(areas, bytes)).toBe(text);
  });
});
