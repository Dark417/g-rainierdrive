// P14-F3-T1: Paradise Inn, its annex, the visitor centre, the ranger station and the climbing centre stand on their OSM
// outlines: the hero route ends 50 to 150 m from the inn, no part is over a road, the roofs carry snow, and all
// together are at most 15,000 triangles.
import { describe, expect, it } from 'vitest';
import { Mesh } from 'three';
import { buildCompoundModel, createTreeFinder, partsBounds, type CompoundModelSpec, type Tree } from '../../src/engine/scenery';
import { PARADISE_SNOW, cityWorld, createParadise, game, isInsideLandmark, paradiseSight } from '../../src/games/rainier-drive';
import { forest } from '../../src/games/rainier-drive/forest';

const { enu, graph, corridor } = cityWorld();
const models = createParadise(enu, corridor);
const inn = models.find((m) => m.id === 'paradise-inn')!;

/** Every box of `m` sampled on a 5 x 5 grid of its footprint: world (x, z), its underside and top. */
function samples(m: CompoundModelSpec): { x: number; z: number; bottom: number; top: number; color: number }[] {
  const out = [];
  for (const p of m.parts) {
    if (p.kind !== 'box') throw new Error('only boxes');
    const yaw = p.rot?.[1] ?? 0, c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) {
      const lx = (i / 2) * (p.size[0] / 2), lz = (k / 2) * (p.size[2] / 2);
      out.push({
        x: m.position.x + p.pos[0] + lx * c + lz * s, z: m.position.z + p.pos[2] - lx * s + lz * c,
        bottom: m.position.y + p.pos[1] - p.size[1] / 2, top: m.position.y + p.pos[1] + p.size[1] / 2, color: p.color,
      });
    }
  }
  return out;
}

describe('Paradise (P14-F3-T1)', () => {
  it('the hero route ends 50 to 150 m from the inn, and the visitor centre stands by the road before it', () => {
    const end = enu.toLocal(game.routes.hero[game.routes.hero.length - 1]);
    const toWalls = (m: CompoundModelSpec): number => Math.min(...samples(m).map((s) => Math.hypot(s.x - end.x, s.z - end.z)));
    const d = toWalls(inn);
    console.log(`route end to the inn's nearest wall: ${d.toFixed(0)} m; to the visitor centre: ${toWalls(models.find((m) => m.id === 'paradise-visitor-center')!).toFixed(0)} m`);
    expect(d).toBeGreaterThanOrEqual(50);
    expect(d).toBeLessThanOrEqual(150);
    expect(toWalls(models.find((m) => m.id === 'paradise-visitor-center')!)).toBeLessThan(60);
  });

  it('stands at the real places: each model covers its OSM outline and little else', () => {
    // the inn's outline (way 122743040): its corners lie within a cell of a wall, and the model is no wider than the outline
    const corners = [[46.7869556, -121.7340555], [46.7866529, -121.7343751], [46.7865321, -121.734131], [46.7872366, -121.7336724], [46.786682, -121.7334792]].map(([lat, lon]) => enu.toLocal({ lat, lon }));
    const walls = samples(inn);
    for (const c of corners) expect(Math.min(...walls.map((s) => Math.hypot(s.x - c.x, s.z - c.z)))).toBeLessThan(2.2);
    const far = Math.max(...walls.map((s) => Math.hypot(s.x - inn.position.x, s.z - inn.position.z)));
    expect(far).toBeLessThan(inn.excludeRadius);
    expect(models.map((m) => m.id)).toEqual(['paradise-inn', 'paradise-inn-annex', 'paradise-visitor-center', 'paradise-ranger-station', 'paradise-climbing-center']);
    // the annex has 6 floors, the inn 3: the annex is the higher
    expect(partsBounds(models[1].parts).max.y).toBeGreaterThan(partsBounds(inn.parts).max.y + 5);
  });

  it('no part is over a road', () => {
    for (const m of models) {
      const over = samples(m).filter((s) => corridor.surfaceHeight({ x: s.x, y: s.top + 100, z: s.z }) !== null);
      expect(over.length, `${m.id}: parts over a road`).toBe(0);
    }
  });

  it('the roofs carry snow: from above only snow shows, and the walls reach under the ground', () => {
    for (const m of models) {
      const all = samples(m);
      const roofs = all.filter((s) => s.color === PARADISE_SNOW), walls = all.filter((s) => s.color !== PARADISE_SNOW);
      expect(roofs.length).toBeGreaterThan(0);
      const wallTop = Math.max(...walls.map((s) => s.top));
      expect(Math.min(...roofs.map((s) => s.bottom))).toBeCloseTo(wallTop, 6); // snow lies on the walls' top...
      // ...over all of them: both fill the same cells
      const area = (snow: boolean): number => m.parts.filter((p) => (p.color === PARADISE_SNOW) === snow).reduce((a, p) => a + (p.kind === 'box' ? p.size[0] * p.size[2] : 0), 0);
      expect(area(true)).toBeCloseTo(area(false), 6);
      expect(area(true)).toBeGreaterThan(40);
      expect(Math.max(...roofs.map((s) => s.top))).toBeGreaterThan(wallTop + 2); // a roof that rises, not a flat lid
      expect(Math.min(...walls.map((s) => s.bottom))).toBeLessThan(m.position.y - 5);
    }
  });

  it('leaves out OSM boxes under the buildings, and is at most 15,000 triangles in all, one mesh per colour', () => {
    let tris = 0;
    for (const m of models) {
      expect(isInsideLandmark(models, m.position.x, m.position.z)).toBe(true);
      const built = buildCompoundModel(m);
      let meshes = 0;
      built.group.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        meshes++;
        tris += (o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute('position').count) / 3;
      });
      expect(meshes).toBe(2);
      built.dispose();
    }
    console.log(`Paradise: ${models.reduce((a, m) => a + m.parts.length, 0)} parts, ${tris} triangles`);
    expect(tris).toBeLessThanOrEqual(15_000);
  });

  // P14-F5-T8: the buildings can be seen from the road: no generated tree between the nearest road and a building
  it('no tree stands between the nearest road and a building; every other tree stays', () => {
    const woods = (taken: (x: number, z: number) => boolean): Tree[] => {
      const finder = createTreeFinder(graph, forest((p) => enu.toLatLon(p), taken));
      const seen = new Map<string, Tree>();
      for (const m of models) for (const t of finder.near(m.position, 260)) seen.set(`${t.x},${t.z}`, t);
      return [...seen.values()];
    };
    const inModel = (x: number, z: number): boolean => isInsideLandmark(models, x, z);
    const sight = paradiseSight(models, corridor);
    /** Trees whose crown reaches the line from the nearest road to the middle of a building. */
    const onLines = (trees: Tree[]): number => {
      let n = 0;
      for (const m of models) {
        const a = corridor.nearestValidPose({ x: m.position.x, y: 0, z: m.position.z }).position, b = m.position;
        const dx = b.x - a.x, dz = b.z - a.z;
        for (const t of trees) {
          const k = Math.max(0, Math.min(1, ((t.x - a.x) * dx + (t.z - a.z) * dz) / (dx * dx + dz * dz)));
          if (Math.hypot(t.x - a.x - k * dx, t.z - a.z - k * dz) <= t.radius) n++;
        }
      }
      return n;
    };
    const before = woods(inModel), after = woods((x, z) => inModel(x, z) || sight(x, z));
    console.log(`Paradise: ${before.length} trees around the buildings, ${onLines(before)} on a line of sight; ${after.length} left`);
    expect(onLines(before)).toBeGreaterThan(0); // the flaw of the pictures
    expect(onLines(after)).toBe(0);
    // only trees in the lines of sight are gone, and none is new
    expect(after).toEqual(before.filter((t) => !sight(t.x, t.z)));
    expect(after.length).toBeGreaterThan(before.length * 0.5);
  });
});
