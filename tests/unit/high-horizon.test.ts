// P12-F4-T3: the land on the horizon from the air: no steps, mountains where they are, no broken pixels of the source.
import { describe, expect, it } from 'vitest';
import type { Mesh } from 'three';
import { createEnu } from '../../src/engine/geo';
import { backdropRegionAt, buildBackdropStrip, destination, type BackdropJson } from '../../src/engine/scenery/backdrop';
import { backdropDrop, createBackdropLayer } from '../../src/engine/scenery/backdrop-layer';
import { HIGH_BINS, HIGH_RINGS_KM, buildHighHorizon, highPlaceAt, type HighHorizonJson } from '../../src/engine/scenery/high-horizon';
import { LAUNCHES } from '../../src/games/rainier-drive/launches';
import { withoutSpikes } from '../../tools/lib/z9-heights';
import curtains from '../../data/backdrop.json';
import json from '../../data/high-horizon.json';

const data = json as unknown as HighHorizonJson, old = curtains as unknown as BackdropJson;
const enu = createEnu({ lat: 47.6205, lon: -122.3493 });
const DEG = 180 / Math.PI;
type Eye = { x: number; y: number; z: number };
interface Shape { positions: ArrayLike<number>; indices: ArrayLike<number> }

/** The highest angle (degrees) at which a ray at `bearing` meets an edge of the shape from `from` metres on; heights drop as the layer makes them. */
function skyline(s: Shape, eye: Eye, from = 30_000): (bearing: number) => number {
  const P = s.positions, edges: number[][] = [];
  for (let t = 0; t < s.indices.length; t += 3) {
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
      const e = [s.indices[t + i], s.indices[t + j]].flatMap((v) => {
        const x = P[v * 3] - eye.x, z = P[v * 3 + 2] - eye.z;
        return [x, P[v * 3 + 1] - backdropDrop(Math.hypot(x, z)) - eye.y, z];
      });
      edges.push(e);
    }
  }
  return (bearing) => {
    const ux = Math.sin(bearing / DEG), uz = -Math.cos(bearing / DEG);
    let best = -90;
    for (const [ax, ay, az, bx, by, bz] of edges) {
      const ca = ux * az - uz * ax, cb = ux * bz - uz * bx;
      if (ca * cb > 0 || ca === cb) continue;
      const t = ca / (ca - cb), d = (ax + t * (bx - ax)) * ux + (az + t * (bz - az)) * uz;
      if (d > from) best = Math.max(best, Math.atan2(ay + t * (by - ay), d) * DEG);
    }
    return best;
  };
}
/** The largest change of the skyline between two bearings 0.1 degrees apart, all the way round. */
function largestStep(s: Shape, eye: Eye, from?: number): number {
  const line = skyline(s, eye, from);
  let most = 0, last = line(359.9);
  for (let b = 0; b < 360; b += 0.1) { const now = line(b); most = Math.max(most, Math.abs(now - last)); last = now; }
  return most;
}
const eyeAt = (l: (typeof LAUNCHES)[number], forward: number, down: number): Eye => {
  const p = enu.toLocal(destination(l.at.lat, l.at.lon, l.heading, forward));
  return { x: p.x, y: l.height - down, z: p.z };
};

describe('the horizon from the air (P12-F4-T3)', () => {
  it('has one ring of points per distance for every launch place, finite and facing up', () => {
    expect(Object.keys(data.places)).toEqual(LAUNCHES.map((l) => l.id));
    expect(data.meta).toMatchObject({ ringsKm: [...HIGH_RINGS_KM], bins: HIGH_BINS });
    for (const l of LAUNCHES) {
      const s = buildHighHorizon(data.places[l.id], enu), n = 360 * HIGH_BINS;
      expect(s.alts).toHaveLength(n * (HIGH_RINGS_KM.length - 1));
      expect(s.positions.every(Number.isFinite)).toBe(true);
      expect(s.colors.every((c) => c >= 0 && c <= 1)).toBe(true);
      const at = enu.toLocal(l.at);
      expect(highPlaceAt(data, enu, at.x + 3000, at.z)).toBe(l.id);
    }
  });

  it('no steps, at the start and after 8 km of flight; the curtains made for the roads fail the same check at Camp Muir', () => {
    for (const l of LAUNCHES) {
      const s = buildHighHorizon(data.places[l.id], enu);
      // the rings from 36 km on: nearer land is the terrain's after 8 km of flight
      const far = { positions: s.positions, indices: s.indices.slice(HIGH_RINGS_KM.indexOf(36) * 360 * HIGH_BINS * 6) };
      for (const step of [largestStep(far, eyeAt(l, 0, 0), 1), largestStep(far, eyeAt(l, 8000, Math.min(900, l.height / 2)), 1)]) {
        console.log(`${l.id}: largest step ${step.toFixed(2)} degrees`);
        expect(step, l.id).toBeLessThan(0.25);
      }
    }
    const muir = eyeAt(LAUNCHES[0], 0, 0);
    expect(largestStep(buildBackdropStrip(old.regions[backdropRegionAt(old, enu, muir.x, muir.z)], enu), muir)).toBeGreaterThan(0.4);
  }, 120_000);

  it('Adams, St. Helens and Hood stand where they are, seen from Camp Muir', () => {
    const eye = eyeAt(LAUNCHES[0], 0, 0), line = skyline(buildHighHorizon(data.places.campMuir, enu), eye);
    for (const [name, lat, lon, alt] of [['Adams', 46.2024, -121.4909, 3743], ['St. Helens', 46.1914, -122.1956, 2549], ['Hood', 45.3735, -121.6959, 3429]] as const) {
      const top = enu.toLocal({ lat, lon }), x = top.x - eye.x, z = top.z - eye.z, d = Math.hypot(x, z);
      const bearing = Math.atan2(x, -z) * DEG, height = Math.atan2(alt - backdropDrop(d) - eye.y, d) * DEG;
      const round = Array.from({ length: 21 }, (_, k) => line(bearing + (k - 10) * 0.05));
      expect(Math.abs(Math.max(...round) - height), name).toBeLessThan(0.15);
    }
  }, 60_000);

  it('no point of either horizon is higher than Rainier, and a broken pixel goes while a summit stays', () => {
    for (const p of Object.values(data.places)) for (const r of p.rings) for (let k = 1; k < r.length; k += 2) expect(r[k] * 10).toBeLessThanOrEqual(4400);
    for (const r of Object.values(old.regions)) for (const b of r.bands) for (let k = 2; k < b.length; k += 3) expect(b[k]).toBeLessThanOrEqual(4400);
    const size = 20, hill = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) hill[y * size + x] = 3000 - 150 * Math.hypot(x - 10, y - 10); // 36 degrees steep
    const broken = hill.slice();
    broken[3 * size + 4] = 6020;
    broken[3 * size + 5] = -1900;
    const clean = withoutSpikes(broken, size);
    expect(clean[10 * size + 10]).toBe(3000);
    expect(Math.abs(clean[3 * size + 4] - hill[3 * size + 4])).toBeLessThan(150);
    expect(Math.abs(clean[3 * size + 5] - hill[3 * size + 5])).toBeLessThan(150);
  });

  it('the layer shows the sheet only while the player flies, and then the curtains as before', () => {
    const layer = createBackdropLayer(old, enu, data), [curtain, sheet] = layer.group.children as Mesh[];
    const muir = eyeAt(LAUNCHES[0], 0, 0);
    const shown = (o: Mesh): boolean => o.layers.mask !== 0;
    layer.update(muir);
    const before = [...curtain.geometry.getIndex()!.array];
    expect([shown(curtain), shown(sheet)]).toEqual([true, false]);
    layer.fromAbove(true);
    layer.update(muir);
    expect([shown(curtain), shown(sheet)]).toEqual([false, true]);
    expect(sheet.geometry.getIndex()!.count).toBeGreaterThan(50_000);
    expect(layer.coversSea()).toBe(false); // no terrain loaded: the water plane stays
    layer.fromAbove(false);
    layer.update(muir);
    expect([shown(curtain), shown(sheet)]).toEqual([true, false]);
    expect([...curtain.geometry.getIndex()!.array]).toEqual(before);
    layer.dispose();
  });
});
