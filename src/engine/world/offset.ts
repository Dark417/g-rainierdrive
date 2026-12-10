import type { Vec3 } from '../sim';

const MIN_GAP = 0.05;

// Axes: x = east, z = south, y = up. Seen from above, "left" of a travel
// direction (dx, dz) is (dz, -dx): heading east (+x) the left side is north (-z),
// heading north (-z) the left side is west (-x).
function leftNormal(a: Vec3, b: Vec3): { x: number; z: number } {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  return { x: dz / len, z: -dx / len };
}

function dedupe(pts: Vec3[]): Vec3[] {
  const out: Vec3[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p.x - q.x, p.z - q.z) >= MIN_GAP) out.push(p);
  }
  return out;
}

/**
 * Offsets a polyline by d metres; d > 0 goes to the left of the travel direction.
 * Corners use a miter; when the miter is longer than 2|d| a bevel (two points) is used.
 * Returns [] when fewer than 2 distinct points remain.
 */
export function offsetPolyline(pts: Vec3[], d: number): Vec3[] {
  const p = dedupe(pts);
  if (p.length < 2) return [];
  const at = (q: Vec3, n: { x: number; z: number }, s: number): Vec3 => ({ x: q.x + n.x * s, y: 0, z: q.z + n.z * s });

  const out: Vec3[] = [at(p[0], leftNormal(p[0], p[1]), d)];
  for (let i = 1; i < p.length - 1; i++) {
    const na = leftNormal(p[i - 1], p[i]);
    const nb = leftNormal(p[i], p[i + 1]);
    const mx = na.x + nb.x;
    const mz = na.z + nb.z;
    const mLen = Math.hypot(mx, mz); // = 2 cos(half turn angle)
    // miter length |d| / cos(half) > 2|d|  <=>  cos(half) < 0.5  <=>  mLen < 1
    if (mLen < 1) {
      out.push(at(p[i], na, d), at(p[i], nb, d));
    } else {
      // miter point = P + (na+nb)/mLen * d/cos(half) = P + (na+nb) * 2d/mLen^2
      out.push(at(p[i], { x: mx, z: mz }, (2 * d) / (mLen * mLen)));
    }
  }
  const n = p.length;
  out.push(at(p[n - 1], leftNormal(p[n - 2], p[n - 1]), d));
  return out;
}

/** Closed ring: left offset + reversed right offset, first point not repeated. */
export function ribbon(pts: Vec3[], halfWidth: number): Vec3[] {
  const left = offsetPolyline(pts, halfWidth);
  const right = offsetPolyline(pts, -halfWidth);
  return left.concat(right.reverse());
}
