// Tasks P1-5. Polyline offset (miter, bevel past 2|d|) and ribbon. Points are Vec3 with y = 0.
import type { Vec3 } from '../sim';

const DUP_EPS = 0.05;

/** Drops points closer than 0.05 m to the previous kept point. */
function dedupe(pts: Vec3[]): Vec3[] {
  const out: Vec3[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p.x - q.x, p.z - q.z) >= DUP_EPS) out.push(p);
  }
  return out;
}

/** Unit left normal of the segment a -> b (x = east, z = south): heading north gives west. */
function leftNormal(a: Vec3, b: Vec3): { x: number; z: number } {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  return { x: dz / len, z: -dx / len };
}

/**
 * Whether the joint at b is too sharp for one mitred section: past 120 degrees the mitre is longer than twice the half
 * width. With `h` (half width): also past 90 degrees where the mitre is longer than a segment beside the joint.
 * Surface meshes end their strip there and lay a round piece over the joint, like the outline does.
 */
export function isSharp(a: Vec3, b: Vec3, c: Vec3, h = 0): boolean {
  const ux = b.x - a.x, uz = b.z - a.z, vx = c.x - b.x, vz = c.z - b.z;
  const t = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz));
  if (t > (2 * Math.PI) / 3 + 0.005) return true; // (at 120 degrees itself the mitre still fits)
  return h > 0 && t > Math.PI / 2 && h * Math.tan(t / 2) > Math.min(Math.hypot(ux, uz), Math.hypot(vx, vz));
}

/**
 * Offsets a polyline sideways by d metres. Positive d = left of the direction of travel
 * (heading north, +d moves west), negative d = right. Joins are mitred; where the miter
 * would be longer than 2|d| the join is bevelled (two points). Returns [] for fewer than
 * two distinct points.
 */
export function offsetPolyline(pts: Vec3[], d: number): Vec3[] {
  const p = dedupe(pts);
  if (p.length < 2) return [];
  const n = p.length;
  const at = (q: Vec3, nx: number, nz: number, s: number): Vec3 => ({ x: q.x + nx * s, y: 0, z: q.z + nz * s });
  const first = leftNormal(p[0], p[1]);
  const out: Vec3[] = [at(p[0], first.x, first.z, d)];
  for (let i = 1; i < n - 1; i++) {
    const n1 = leftNormal(p[i - 1], p[i]);
    const n2 = leftNormal(p[i], p[i + 1]);
    const mx = n1.x + n2.x;
    const mz = n1.z + n2.z;
    const mlen = Math.hypot(mx, mz);
    // cos of half the turn angle; the miter length is |d| / cosHalf.
    const cosHalf = mlen / 2;
    if (cosHalf > 0.5) {
      out.push(at(p[i], mx / mlen, mz / mlen, d / cosHalf));
    } else {
      out.push(at(p[i], n1.x, n1.z, d), at(p[i], n2.x, n2.z, d));
    }
  }
  const last = leftNormal(p[n - 2], p[n - 1]);
  out.push(at(p[n - 1], last.x, last.z, d));
  return out;
}

/**
 * Road ribbon: the left side (offset +halfWidth) forward, then the right side
 * (offset -halfWidth) backward. The ring is implicitly closed: the first point is not repeated.
 */
export function ribbon(pts: Vec3[], halfWidth: number): Vec3[] {
  const left = offsetPolyline(pts, halfWidth);
  const right = offsetPolyline(pts, -halfWidth);
  return [...left, ...right.reverse()];
}
