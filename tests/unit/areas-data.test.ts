import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { VIEWPOINTS, VIEWPOINT_M, areaM2, distanceM, isSimple, type OffRoadArea } from '../../tools/lib/area-select';

// The committed data of P10-F1-T1 (written by tools/fetch-areas.ts on the PC).
const text = readFileSync(resolve(__dirname, '../../data/areas.json'), 'utf8');
const { areas, attribution } = JSON.parse(text) as { areas: OffRoadArea[]; attribution: string };
const zones = (JSON.parse(readFileSync(resolve(__dirname, '../../data/scenery-areas.json'), 'utf8')) as {
  fine: Record<string, [number, number, number, number]>;
}).fine;

describe('data/areas.json', () => {
  it('is under 500 KB and names its source', () => {
    expect(Buffer.byteLength(text, 'utf8')).toBeLessThan(500_000);
    expect(attribution).toContain('OpenStreetMap');
  });

  it('has simple polygons with a name, a kind and an id of their own', () => {
    expect(areas.length).toBeGreaterThan(VIEWPOINTS.length);
    expect(new Set(areas.map((a) => a.id)).size).toBe(areas.length);
    for (const a of areas) {
      expect(a.name, `${a.id}`).toBeTruthy();
      expect(['parking', 'square', 'viewpoint'], `${a.id}`).toContain(a.kind);
      expect(a.ring.length, `${a.id}`).toBeGreaterThanOrEqual(3);
      expect(a.ring[0], `${a.id} is not closed`).not.toEqual(a.ring[a.ring.length - 1]);
      expect(isSimple(a.ring), `${a.id} ${a.name}`).toBe(true);
      expect(areaM2(a.ring), `${a.id}`).toBeGreaterThan(0);
    }
  });

  it('has every fine zone, and each area lies in its zone', () => {
    const lots = areas.filter((a) => a.zone !== 'viewpoint');
    expect(new Set(lots.map((a) => a.zone))).toEqual(new Set(Object.keys(zones)));
    for (const a of lots) {
      const [s, w, n, e] = zones[a.zone];
      for (const [lat, lon] of a.ring) expect(lat >= s && lat <= n && lon >= w && lon <= e, `${a.id} ${a.zone}`).toBe(true);
    }
  });

  it.each(VIEWPOINTS)('has an area within reach of $name', (v) => {
    const near = areas.filter((a) => a.zone === 'viewpoint' && distanceM(a.ring, v.lat, v.lon) <= VIEWPOINT_M);
    expect(near).toHaveLength(1);
  });
});
