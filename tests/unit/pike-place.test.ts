// P14-F1-T1: the corner of Pike Place and Pike Street: the market sign (own lettering) and clock over the end of Pike
// Street, the arcade along Pike Place; nothing low on the road or the sidewalk, at most 15,000 triangles a model.
import { describe, expect, it } from 'vitest';
import { Mesh } from 'three';
import { buildCompoundModel, type CompoundModelSpec, type PartSpec } from '../../src/engine/scenery';
import { PIKE_CORNER, cityWorld, createP14Landmarks } from '../../src/games/rainier-drive';

const { enu, graph, corridor } = cityWorld();
const lms = createP14Landmarks(enu, corridor);
const corner = lms.find((l) => l.id === 'pike-place-corner')!;
const arcade = lms.find((l) => l.id === 'pike-place-arcade')!;
const J = enu.toLocal(PIKE_CORNER);

/** World (x, z) of model-local (lx, lz), as three.js places a group rotated by `rotationY`. */
function world(lm: CompoundModelSpec, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(lm.rotationY ?? 0), s = Math.sin(lm.rotationY ?? 0);
  return { x: lm.position.x + lx * c + lz * s, z: lm.position.z - lx * s + lz * c };
}
const half = (p: PartSpec): [number, number, number] =>
  p.kind === 'box' ? [p.size[0] / 2, p.size[1] / 2, p.size[2] / 2]
    : p.kind === 'cylinder' ? [Math.max(p.rTop, p.rBottom), p.height / 2, Math.max(p.rTop, p.rBottom)]
      : p.kind === 'cone' ? [p.radius, p.height / 2, p.radius] : [p.radius + p.tube, p.radius + p.tube, p.radius + p.tube];

describe('Pike Place Market corner (P14-F1-T1)', () => {
  it('the corner is where Pike Street ends and Pike Place starts', () => {
    const ends = graph.edges.filter((e) => [e.points[0], e.points[e.points.length - 1]].some((p) => Math.hypot(p.x - J.x, p.z - J.z) < 1));
    expect(ends.map((e) => e.name).sort()).toEqual(['Pike Place', 'Pike Street']);
  });

  it('the sign faces the cars coming down Pike Street, 10 to 40 m beyond its end', () => {
    const pike = graph.edges.find((e) => e.name === 'Pike Street' && e.points.some((p) => Math.hypot(p.x - J.x, p.z - J.z) < 1))!;
    const far = [pike.points[0], pike.points[pike.points.length - 1]].sort((a, b) => Math.hypot(b.x - J.x, b.z - J.z) - Math.hypot(a.x - J.x, a.z - J.z))[0];
    const up = Math.atan2(far.x - J.x, far.z - J.z); // from the corner up the street
    const facing = corner.rotationY!; // the sign's face is local +z
    const off = Math.abs(Math.atan2(Math.sin(up - facing), Math.cos(up - facing)));
    expect(off).toBeLessThan((20 * Math.PI) / 180);
    const sign = corner.parts.find((p) => p.kind === 'box' && p.text)!;
    const at = world(corner, sign.pos[0], sign.pos[2]);
    const d = Math.hypot(at.x - J.x, at.z - J.z);
    expect(d).toBeGreaterThanOrEqual(10);
    expect(d).toBeLessThanOrEqual(40);
  });

  it('the sign words are our own plain lettering (a canvas, no picture file, no logo)', () => {
    const signs = corner.parts.filter((p) => p.kind === 'box' && p.text);
    expect(signs).toHaveLength(1);
    const s = signs[0] as Extract<PartSpec, { kind: 'box' }>;
    expect(s.text!.lines.join(' ')).toBe('PUBLIC MARKET CENTER');
    expect(JSON.stringify(lms)).not.toMatch(/\.(png|jpe?g|svg|webp)/i);
  });

  it('the arcade runs along the south-west side of Pike Place, its front towards the street', () => {
    const pp = graph.edges.filter((e) => e.name === 'Pike Place');
    const toPikePlace = (x: number, z: number): number => Math.min(...pp.flatMap((e) => e.points.slice(1).map((b, k) => {
      const a = e.points[k], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
    })));
    const front = world(arcade, 0, 0), back = world(arcade, 0, -8);
    expect(toPikePlace(front.x, front.z)).toBeGreaterThan(5.5);
    expect(toPikePlace(front.x, front.z)).toBeLessThan(8);
    expect(toPikePlace(back.x, back.z)).toBeGreaterThan(toPikePlace(front.x, front.z) + 6);
    expect(front.x - J.x).toBeLessThan(0); // west of the corner
  });

  it('nothing under 3 m stands on the road or the sidewalk (both are drivable); the rest only over the sidewalk', () => {
    for (const lm of lms) {
      let low = 0, overRoad = 0;
      for (const p of lm.parts) {
        const [hx, hy, hz] = half(p), bottom = p.pos[1] - hy;
        for (let i = -4; i <= 4; i++) for (let k = -2; k <= 2; k++) {
          const at = world(lm, p.pos[0] + (i / 4) * hx, p.pos[2] + (k / 2) * hz);
          const h = corridor.surfaceHeight({ x: at.x, y: lm.position.y + p.pos[1], z: at.z });
          if (h === null) continue;
          if (bottom < 3) low++;
          else if (!((corridor.curbRise?.({ x: at.x, y: h, z: at.z }) ?? 0) > 0)) overRoad++;
        }
      }
      expect(low, `${lm.id}: low parts on the corridor`).toBe(0);
      expect(overRoad, `${lm.id}: parts over the carriageway`).toBe(0);
    }
  });

  it('at most 15,000 triangles a model, one mesh per colour plus the sign', () => {
    for (const lm of lms) {
      const built = buildCompoundModel(lm);
      let tris = 0, meshes = 0;
      built.group.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        meshes++;
        tris += (o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute('position').count) / 3;
      });
      const colours = new Set(lm.parts.filter((p) => !(p.kind === 'box' && p.text)).map((p) => p.color)).size;
      const signs = lm.parts.filter((p) => p.kind === 'box' && p.text).length;
      expect(lm.mergeByColor).toBe(true);
      expect(tris).toBeLessThanOrEqual(15_000);
      expect(meshes).toBe(colours + signs);
      built.dispose();
    }
  });
});
