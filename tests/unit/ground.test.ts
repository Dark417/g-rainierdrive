// PR #12 review (P3): plain ground for the city without terrain tiles stays under every road and covers the chunk.
import { describe, expect, it } from 'vitest';
import { partitionCorridorChunks } from '../../src/engine/world';
import { TELEPORTS, cityWorld } from '../../src/games/rainier-drive';
import { GROUND_DROP, GROUND_STEP, buildChunkGround } from '../../src/games/rainier-drive/ground';

/** Ground height at (x, z) on the grid part (first (n+1)^2 vertices), by the same two triangles per cell. */
function groundAt(pos: Float32Array, x0: number, z0: number, n: number, x: number, z: number): number {
  const m = n + 1;
  const fx = Math.min(n - 1e-9, Math.max(0, (x - x0) / GROUND_STEP)), fz = Math.min(n - 1e-9, Math.max(0, (z - z0) / GROUND_STEP));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const y = (a: number, b: number) => pos[((j + b) * m + i + a) * 3 + 1];
  return u + v <= 1 ? y(0, 0) + (y(1, 0) - y(0, 0)) * u + (y(0, 1) - y(0, 0)) * v
    : y(1, 1) + (y(0, 1) - y(1, 1)) * (1 - u) + (y(1, 0) - y(1, 1)) * (1 - v);
}

describe('plain ground (tiles off)', () => {
  it('lies under every road point of the chunks around Seattle Center and SeaTac, and spans each chunk', () => {
    const { enu, corridor } = cityWorld();
    const index = partitionCorridorChunks(corridor);
    const S = index.chunkSize, n = Math.round(S / GROUND_STEP);
    for (const ll of [TELEPORTS.spaceNeedle, TELEPORTS.seatac, TELEPORTS.i5]) {
      const p = enu.toLocal(ll);
      const chunk = index.chunks.get(`${Math.floor(p.x / S)},${Math.floor(p.z / S)}`)!;
      expect(chunk).toBeTruthy();
      const g = buildChunkGround(chunk, S, { x: 0, y: 0, z: 0 })!;
      const x0 = chunk.cx * S, z0 = chunk.cz * S;
      expect(g.positions[0]).toBe(x0);
      expect(g.positions[(((n + 1) * (n + 1)) - 1) * 3]).toBe(x0 + S);
      let worst = -Infinity;
      const P = chunk.positions, I = chunk.indices;
      for (let t = 0; t < I.length; t += 3) { // every road vertex and triangle centre
        for (const w of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3]]) {
          const q = [0, 1, 2].map((c) => w[0] * P[I[t] * 3 + c] + w[1] * P[I[t + 1] * 3 + c] + w[2] * P[I[t + 2] * 3 + c]);
          worst = Math.max(worst, groundAt(g.positions, x0, z0, n, q[0], q[2]) - q[1]);
        }
      }
      expect(worst, `${ll.lat},${ll.lon}`).toBeLessThanOrEqual(-GROUND_DROP + 1e-3);
    }
  }, 60_000);

  it('stays under a road triangle filed in the next chunk (review PR12 round 2: 47.56497, -122.32264)', () => {
    const { enu, corridor } = cityWorld();
    const index = partitionCorridorChunks(corridor);
    const S = index.chunkSize, n = Math.round(S / GROUND_STEP);
    const p = enu.toLocal({ lat: 47.56497, lon: -122.32264 });
    const cx = Math.floor(p.x / S), cz = Math.floor(p.z / S);
    const chunk = index.chunks.get(`${cx},${cz}`)!;
    const around = [];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const nb = (di || dj) ? index.chunks.get(`${cx + di},${cz + dj}`) : undefined;
      if (nb) around.push(nb);
    }
    const g = buildChunkGround(chunk, S, { x: 0, y: 0, z: 0 }, around)!;
    const x0 = cx * S, z0 = cz * S;
    let worst = -Infinity, samples = 0;
    for (const nb of around) { // every neighbour road vertex and triangle centre inside this chunk
      const P = nb.positions, I = nb.indices;
      for (let t = 0; t < I.length; t += 3) {
        for (const w of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3]]) {
          const q = [0, 1, 2].map((c) => w[0] * P[I[t] * 3 + c] + w[1] * P[I[t + 1] * 3 + c] + w[2] * P[I[t + 2] * 3 + c]);
          if (q[0] < x0 || q[0] > x0 + S || q[2] < z0 || q[2] > z0 + S) continue;
          worst = Math.max(worst, groundAt(g.positions, x0, z0, n, q[0], q[2]) - q[1]);
          samples++;
        }
      }
    }
    expect(samples).toBeGreaterThan(0); // review PR12 round 3 finding 5: the fixture must hit a cross-boundary triangle
    expect(worst).toBeLessThanOrEqual(-GROUND_DROP + 1e-3);
  }, 60_000);
});
