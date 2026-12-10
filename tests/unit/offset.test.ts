import { describe, expect, it } from 'vitest';
import { offsetPolyline, ribbon } from '../../src/engine/world';
import type { Vec3 } from '../../src/engine/sim';

const v = (x: number, z: number): Vec3 => ({ x, y: 0, z });

/** Distance from p to the segment a-b in the xz plane. */
function distToSeg(p: Vec3, a: Vec3, b: Vec3): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

function distToLine(p: Vec3, line: Vec3[]): number {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) best = Math.min(best, distToSeg(p, line[i], line[i + 1]));
  return best;
}

function cross(o: Vec3, a: Vec3, b: Vec3): number {
  return (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
}

/** Proper crossing of segments a-b and c-d (touching at endpoints does not count). */
function segmentsCross(a: Vec3, b: Vec3, c: Vec3, d: Vec3): boolean {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** True if any two non-adjacent segments cross. closed: the last point joins the first. */
function selfCrosses(pts: Vec3[], closed: boolean): boolean {
  const segs: [Vec3, Vec3][] = [];
  for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i], pts[i + 1]]);
  if (closed) segs.push([pts[pts.length - 1], pts[0]]);
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 2; j < segs.length; j++) {
      if (closed && i === 0 && j === segs.length - 1) continue;
      if (segmentsCross(segs[i][0], segs[i][1], segs[j][0], segs[j][1])) return true;
    }
  }
  return false;
}

/** Signed shoelace area in the xz plane. */
function area(ring: Vec3[]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    s += a.x * b.z - b.x * a.z;
  }
  return s / 2;
}

describe('engine/world offsetPolyline', () => {
  it('moves every point of a straight line exactly |d| to the correct side', () => {
    // Heading north (-z): positive d is left = west (-x).
    const north = [v(0, 0), v(0, -50), v(0, -100)];
    const left = offsetPolyline(north, 3);
    expect(left).toHaveLength(3);
    left.forEach((p, i) => {
      expect(p.x).toBeCloseTo(-3, 9);
      expect(p.z).toBeCloseTo(north[i].z, 9);
      expect(p.y).toBe(0);
    });
    // Heading east (+x): negative d is right = south (+z).
    const east = [v(0, 0), v(40, 0)];
    const right = offsetPolyline(east, -2.5);
    right.forEach((p, i) => {
      expect(p.x).toBeCloseTo(east[i].x, 9);
      expect(p.z).toBeCloseTo(2.5, 9);
    });
  });

  it('mitres a 90 degree corner at d*sqrt(2) with no crossing segments', () => {
    const corner = v(0, -100);
    const line = [v(0, 0), corner, v(100, -100)]; // north, then turn right to east
    for (const d of [4, -4]) {
      const out = offsetPolyline(line, d);
      expect(out).toHaveLength(3);
      expect(Math.hypot(out[1].x - corner.x, out[1].z - corner.z)).toBeCloseTo(Math.abs(d) * Math.SQRT2, 9);
      expect(selfCrosses(out, false)).toBe(false);
      for (const p of [out[0], out[2]]) expect(distToLine(p, line)).toBeCloseTo(Math.abs(d), 9);
    }
  });

  it('bevels a 170 degree turn and stays within 2|d| of the centre line', () => {
    const turn = (170 * Math.PI) / 180;
    // Head north 100 m, then turn 170 degrees back.
    const line = [v(0, 0), v(0, -100), v(100 * Math.sin(turn), -100 - 100 * Math.cos(turn))];
    for (const d of [3, -3]) {
      const out = offsetPolyline(line, d);
      expect(out).toHaveLength(4); // the corner becomes two points
      for (const p of out) {
        expect(Number.isFinite(p.x) && Number.isFinite(p.z)).toBe(true);
        expect(distToLine(p, line)).toBeLessThanOrEqual(2 * Math.abs(d) + 1e-9);
      }
    }
  });
});

describe('engine/world ribbon', () => {
  it('drops near-duplicate points and returns a simple ring of area length * 2 * halfWidth', () => {
    const line = [v(0, 0), v(0.01, -0.02), v(0, -60), v(0, -60.03), v(0, -60.04), v(0, -120)];
    const off = offsetPolyline(line, 2);
    expect(off).toHaveLength(3);
    for (const p of off) expect(Number.isNaN(p.x) || Number.isNaN(p.z)).toBe(false);
    for (let i = 0; i < off.length - 1; i++) {
      expect(Math.hypot(off[i + 1].x - off[i].x, off[i + 1].z - off[i].z)).toBeGreaterThan(0.05);
    }

    const ring = ribbon(line, 3.5);
    expect(ring).toHaveLength(6);
    for (const p of ring) expect(Number.isFinite(p.x) && Number.isFinite(p.z)).toBe(true);
    // Left side forward (west of a northbound line), right side back.
    expect(ring[0].x).toBeCloseTo(-3.5, 2);
    expect(ring[2].x).toBeCloseTo(-3.5, 2);
    expect(ring[3].x).toBeCloseTo(3.5, 2);
    expect(selfCrosses(ring, true)).toBe(false);
    expect(Math.abs(area(ring))).toBeCloseTo(120 * 2 * 3.5, 0);
  });

  it('returns no points for a line that collapses to one point', () => {
    expect(offsetPolyline([v(1, 1), v(1.01, 1.01)], 2)).toEqual([]);
  });
});
