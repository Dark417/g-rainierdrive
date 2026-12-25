// The corridor's squares (`region`) inside one box of whole squares, as one piece: tests that drive in downtown's
// 2 km square keep doing so since the squares are 1 km (P13-F0-T1).
import type { Corridor } from '../../src/engine/world/corridor';

type Region = NonNullable<ReturnType<NonNullable<Corridor['region']>>>;

/** Regions of `c` covering x and z from `x0` to `x1` (m, multiples of `c.regionSize`), merged; strip triangles keep their kind. */
export function regionSquare(c: Corridor, x0 = 0, z0 = 0, x1 = 2_000, z1 = 2_000): Region {
  const S = c.regionSize!, parts: Region[] = [];
  for (let ci = Math.floor(x0 / S); ci < Math.ceil(x1 / S); ci++) {
    for (let cj = Math.floor(z0 / S); cj < Math.ceil(z1 / S); cj++) {
      const r = c.region!(ci, cj);
      if (r) parts.push(r);
    }
  }
  const cat = <T extends Float32Array>(make: new (n: number) => T, of: (r: Region) => T): T => {
    const out = new make(parts.reduce((n, r) => n + of(r).length, 0));
    let k = 0;
    for (const r of parts) { out.set(of(r), k); k += of(r).length; }
    return out;
  };
  // road triangles first, then strip triangles, as one region has them
  const road: number[] = [], strip: number[] = [], roadGroups: number[] = [], stripGroups: number[] = [];
  let base = 0;
  for (const r of parts) {
    const cut = r.roadIndices ?? r.indices.length;
    for (let k = 0; k < r.indices.length; k++) (k < cut ? road : strip).push(r.indices[k] + base);
    for (let t = 0; t < r.groups.length; t++) (t * 3 < cut ? roadGroups : stripGroups).push(r.groups[t]);
    base += r.positions.length / 3;
  }
  const soft = parts.some((r) => r.roadIndices !== undefined);
  return {
    positions: cat(Float32Array, (r) => r.positions),
    indices: Uint32Array.from([...road, ...strip]),
    groups: Int32Array.from([...roadGroups, ...stripGroups]),
    boxes: parts.flatMap((r) => r.boxes),
    walls: cat(Float32Array, (r) => r.walls),
    wallY: cat(Float32Array, (r) => r.wallY),
    ...(soft ? { roadIndices: road.length } : {}),
  };
}
