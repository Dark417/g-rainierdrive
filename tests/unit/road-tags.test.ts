// P10-F10-T1: carriageway width and shoulders, from OSM tags to the road graph.
import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { buildRoadGraph, type LoopRoadsJson } from '../../src/engine/world';
import { metres, roadSideTags } from '../../tools/lib/road-tags';

describe('tags', () => {
  it('reads metres and feet, refuses the rest', () => {
    expect([metres('7'), metres('7.3 m'), metres('24 ft'), metres("24'"), metres('24\'6"')]).toEqual([7, 7.3, 7.32, 7.32, 7.47]);
    expect([metres(undefined), metres('wide'), metres('7;8'), metres('-3')]).toEqual([null, null, null, null]);
  });

  it('gives only what OSM says; left and right follow a reversed way', () => {
    expect(roadSideTags({ highway: 'primary' })).toEqual({});
    expect(roadSideTags({ width: '8', shoulder: 'yes' })).toEqual({ width: 8, shoulder: 'both' });
    expect(roadSideTags({ 'shoulder:right': '2.4' })).toEqual({ shoulder: 'right' });
    expect(roadSideTags({ 'shoulder:right': '2.4' }, true)).toEqual({ shoulder: 'left' });
    expect(roadSideTags({ 'shoulder:left': 'yes', 'shoulder:right': 'yes' })).toEqual({ shoulder: 'both' });
    expect(roadSideTags({ 'shoulder:both': 'no' })).toEqual({ shoulder: 'no' });
  });
});

describe('road graph', () => {
  const width = (lanes: number | null, w?: number): number => {
    const way = { id: 1, name: '', ref: '', highway: 'secondary', lanes, oneway: false, bridge: false, tunnel: false, covered: false, nodes: [1, 2], ...(w !== undefined && { width: w }) };
    const data = { meta: { source: '', fetchedAt: '', origin: [47.6, -122.3], gridBbox: [0, 0, 0, 0] }, nodes: { 1: [47.6, -122.3], 2: [47.601, -122.3] }, ways: [way] } as unknown as LoopRoadsJson;
    return buildRoadGraph(data, createEnu({ lat: 47.6, lon: -122.3 })).edges[0].width;
  };
  it('a mapped width replaces the estimate when it fits the lanes', () => {
    expect([width(2), width(2, 8.2), width(1, 6)]).toEqual([7, 8.2, 6]);
    expect([width(2, 24), width(2, 4), width(1, 3)]).toEqual([7, 7, 5.5]); // feet without a unit; a typo; never under 5.5 m
  });
});
