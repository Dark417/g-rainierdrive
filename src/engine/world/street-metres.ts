// P10-F10: how built-up a place is, read from the road graph alone (there is no land-use data yet).
import type { RoadGraph } from './roadgraph';

const SQUARE = 400;

/** Metres of road in the 400 m square that holds (x, z); each square is counted when first asked. */
export function createStreetMetres(graph: RoadGraph): (x: number, z: number) => number {
  const known = new Map<string, number>();
  return (x, z) => {
    const i = Math.floor(x / SQUARE), j = Math.floor(z / SQUARE), key = `${i},${j}`;
    let sum = known.get(key);
    if (sum === undefined) {
      sum = 0;
      for (const e of graph.edgesNear(i * SQUARE, j * SQUARE, (i + 1) * SQUARE, (j + 1) * SQUARE)) {
        for (let k = 1; k < e.points.length; k++) {
          const a = e.points[k - 1], b = e.points[k];
          if (Math.floor((a.x + b.x) / 2 / SQUARE) === i && Math.floor((a.z + b.z) / 2 / SQUARE) === j) sum += Math.hypot(b.x - a.x, b.z - a.z);
        }
      }
      known.set(key, sum);
    }
    return sum;
  };
}
