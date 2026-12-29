// P14-F2-T1: the SeaTac terminal and its garage: the canopy over the drop-off is at least 5 m over every road under it,
// no wall or hall stands on the road, at most 15,000 triangles a model.
import { describe, expect, it } from 'vitest';
import { Mesh } from 'three';
import { buildCompoundModel, type CompoundModelSpec } from '../../src/engine/scenery';
import { SEATAC_CANOPY_CLEAR_M, cityWorld, createSeatacTerminal, isInsideLandmark } from '../../src/games/rainier-drive';

const { enu, graph, corridor } = cityWorld();
const models = createSeatacTerminal(enu, corridor);
const terminal = models.find((m) => m.id === 'seatac-terminal')!;

/** Every box of `m` sampled on a 9 x 9 grid of its footprint: world (x, z) and the box's underside. */
function samples(m: CompoundModelSpec): { x: number; z: number; bottom: number; color: number }[] {
  const out = [];
  for (const p of m.parts) {
    if (p.kind !== 'box') continue;
    const yaw = p.rot?.[1] ?? 0, c = Math.cos(yaw), s = Math.sin(yaw), bottom = m.position.y + p.pos[1] - p.size[1] / 2;
    for (let i = -4; i <= 4; i++) for (let k = -4; k <= 4; k++) {
      const lx = (i / 4) * (p.size[0] / 2), lz = (k / 4) * (p.size[2] / 2);
      out.push({ x: m.position.x + p.pos[0] + lx * c + lz * s, z: m.position.z + p.pos[2] - lx * s + lz * c, bottom, color: p.color });
    }
  }
  return out;
}

describe('SeaTac terminal (P14-F2-T1)', () => {
  it('stands on the west side of Air Cargo Road and Departures Drive, the garage inside their bend', () => {
    const near = (name: string, p: { x: number; z: number }): number => Math.min(...graph.edges.filter((e) => e.name === name).flatMap((e) => e.points.map((q) => Math.hypot(q.x - p.x, q.z - p.z))));
    expect(near('Departures Drive', terminal.position)).toBeLessThan(90);
    const garage = models.find((m) => m.id === 'seatac-garage')!;
    expect(garage.position.x).toBeGreaterThan(terminal.position.x + 150);
  });

  it('the canopy is at least 5 m over every road under it, and it covers the drop-off lanes', () => {
    const canopy = samples(terminal).filter((s) => s.color === 0xe8ecef);
    let over = 0, least = Infinity;
    for (const s of canopy) {
      const h = corridor.surfaceHeight({ x: s.x, y: s.bottom, z: s.z });
      if (h === null) continue;
      over++;
      least = Math.min(least, s.bottom - h);
    }
    console.log(`canopy: ${canopy.length} samples, ${over} over a road, least clearance ${least.toFixed(2)} m`);
    expect(SEATAC_CANOPY_CLEAR_M).toBeGreaterThanOrEqual(5);
    expect(over).toBeGreaterThan(canopy.length * 0.3);
    expect(least).toBeGreaterThanOrEqual(5);
  });

  it('no wall, hall, glass or garage level stands on the road', () => {
    for (const m of models) {
      const low = samples(m).filter((s) => {
        const h = corridor.surfaceHeight({ x: s.x, y: s.bottom, z: s.z });
        return h !== null && s.bottom - h < 5;
      });
      expect(low.length, `${m.id}: low parts over the road`).toBe(0);
    }
  });

  it('leaves out the OSM boxes under the terminal and the garage', () => {
    for (const m of models) expect(isInsideLandmark(models, m.position.x, m.position.z)).toBe(true);
  });

  it('at most 15,000 triangles a model, one mesh per colour', () => {
    for (const m of models) {
      const built = buildCompoundModel(m);
      let tris = 0, meshes = 0;
      built.group.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        meshes++;
        tris += (o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute('position').count) / 3;
      });
      expect(tris).toBeLessThanOrEqual(15_000);
      expect(meshes).toBe(new Set(m.parts.map((p) => p.color)).size);
      built.dispose();
    }
  });
});
