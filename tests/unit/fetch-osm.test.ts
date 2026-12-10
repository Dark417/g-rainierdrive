import { describe, expect, it } from 'vitest';
import { buildRoadData, normaliseWay, QUERIES, type OsmElement } from '../../tools/fetch-osm';

const way = (id: number, tags: Record<string, string>, nodes = [1, 2, 3]): OsmElement => ({ type: 'way', id, nodes, tags });

describe('fetch-osm normalisation', () => {
  it('parses lanes, null when missing or unparsable', () => {
    expect(normaliseWay(way(1, { highway: 'primary', lanes: '4' }))!.lanes).toBe(4);
    expect(normaliseWay(way(2, { highway: 'primary' }))!.lanes).toBeNull();
    expect(normaliseWay(way(3, { highway: 'primary', lanes: '2;3' }))!.lanes).toBeNull();
  });
  it('reverses nodes for oneway=-1 and marks oneway', () => {
    const w = normaliseWay(way(1, { highway: 'residential', oneway: '-1' }))!;
    expect(w.nodes).toEqual([3, 2, 1]);
    expect(w.oneway).toBe(true);
  });
  it('defaults motorway and roundabout to oneway, others to two-way, honours oneway=no', () => {
    expect(normaliseWay(way(1, { highway: 'motorway' }))!.oneway).toBe(true);
    expect(normaliseWay(way(2, { highway: 'residential', junction: 'roundabout' }))!.oneway).toBe(true);
    expect(normaliseWay(way(3, { highway: 'residential' }))!.oneway).toBe(false);
    expect(normaliseWay(way(4, { highway: 'motorway', oneway: 'no' }))!.oneway).toBe(false);
  });
  it('skips reversible, non-drivable classes and SR 99 tunnels', () => {
    expect(normaliseWay(way(1, { highway: 'motorway', oneway: 'reversible' }))).toBeNull();
    expect(normaliseWay(way(2, { highway: 'footway' }))).toBeNull();
    expect(normaliseWay(way(3, { highway: 'trunk', ref: 'SR 99', tunnel: 'yes' }))).toBeNull();
    expect(normaliseWay(way(4, { highway: 'primary', ref: 'SR 99', bridge: 'yes' }))!.bridge).toBe(true);
  });
  it('merges, dedupes and sorts output by id, keeping only used nodes', () => {
    const a: OsmElement[] = [
      { type: 'node', id: 9, lat: 1.123456789, lon: 2 }, { type: 'node', id: 3, lat: 3, lon: 4 },
      { type: 'node', id: 5, lat: 5, lon: 6 }, { type: 'node', id: 77, lat: 7, lon: 8 },
      way(20, { highway: 'primary' }, [9, 3]),
    ];
    const b: OsmElement[] = [way(10, { highway: 'primary', name: 'X' }, [5, 9]), way(20, { highway: 'primary' }, [9, 3])];
    const d = buildRoadData([a, b], 'T');
    expect(d.ways.map((w) => w.id)).toEqual([10, 20]);
    expect(Object.keys(d.nodes)).toEqual(['3', '5', '9']);
    expect(d.nodes['9']).toEqual([1.1234568, 2]);
  });
  it('throws when a used node has no coordinates', () => {
    expect(() => buildRoadData([[way(1, { highway: 'primary' }, [1, 2])]], 'T')).toThrow();
  });
  it('has three queries', () => expect(QUERIES).toHaveLength(3));
});
