// P13-F1-T1: draws the road paint of the 3 x 3 road squares round the car as two meshes (yellow, white), so the paint
// costs 2 draw calls however many squares are loaded (card S1: at most 4 per feature). Rebuilt when the car enters
// another square; each square's strips are made once and kept while the square is near.
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshLambertMaterial } from 'three';
import type { Vec3 } from '../sim';
import type { RoadEdge, RoadGraph } from '../world';
import { crossingsIn, junctionTrimsNear, paintMesh, quadMesh, stripsIn, type PaintQuad, type PaintStrip } from './road-paint';

export interface RoadPaintLayer {
  /** World-space group (attach it to the view). */
  readonly group: Group;
  /** Follows the car: builds the paint of the squares round `focus` when it entered another square. */
  update(focus: Vec3): void;
  /** Pieces drawn now (strips; white also crosswalk bars and stop lines), for checks. */
  count(): { yellow: number; white: number };
  /** Frees the GPU memory of both meshes (the geometries drawn last and the two materials). */
  dispose(): void;
}

const YELLOW = 0xd8b23a;
const WHITE = 0xe8e8e8;

/** `town`: streets that get crosswalks and stop lines at their junctions (P13-F1-T2); without it, none. */
export function createRoadPaintLayer(graph: RoadGraph, squareM: number, town?: (e: RoadEdge) => boolean): RoadPaintLayer {
  const trims = junctionTrimsNear(graph);
  const group = new Group();
  group.name = 'road-paint';
  const material = (color: number) =>
    // drawn over the road: 5 cm above it and pulled towards the camera, so it never flickers into the asphalt
    new MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const meshes = { yellow: new Mesh(new BufferGeometry(), material(YELLOW)), white: new Mesh(new BufferGeometry(), material(WHITE)) };
  for (const [name, m] of Object.entries(meshes)) {
    m.name = name;
    m.frustumCulled = false;
    m.userData.__noCastShadow = true; // a road decal: takes shadows, casts none (`render/shadows.ts`)
    group.add(m);
  }
  const squares = new Map<string, { yellow: PaintStrip[]; white: PaintStrip[]; quads: PaintQuad[] }>();
  const square = (ci: number, cj: number) => {
    const key = `${ci},${cj}`;
    let s = squares.get(key);
    if (!s) {
      const box = [ci * squareM, cj * squareM, (ci + 1) * squareM, (cj + 1) * squareM] as const;
      const all = stripsIn(graph, trims, ...box, town);
      const quads: PaintQuad[] = [];
      if (town) for (const c of crossingsIn(graph, trims, town, ...box)) quads.push(...c.bars, ...(c.stop ? [c.stop] : []));
      s = { yellow: all.filter((p) => p.line.color === 'yellow'), white: all.filter((p) => p.line.color === 'white'), quads };
      squares.set(key, s);
    }
    return s;
  };
  let at: string | null = null;
  const counts = { yellow: 0, white: 0 };
  return {
    group,
    update(focus) {
      const ci = Math.floor(focus.x / squareM), cj = Math.floor(focus.z / squareM);
      const key = `${ci},${cj}`;
      if (key === at) return;
      at = key;
      for (const k of squares.keys()) {
        const [i, j] = k.split(',').map(Number);
        if (Math.abs(i - ci) > 2 || Math.abs(j - cj) > 2) squares.delete(k);
      }
      const near = { yellow: [] as PaintStrip[], white: [] as PaintStrip[] };
      const quads: PaintQuad[] = [];
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          const s = square(ci + di, cj + dj);
          for (const p of s.yellow) near.yellow.push(p);
          for (const p of s.white) near.white.push(p);
          for (const q of s.quads) quads.push(q);
        }
      }
      // vertices relative to the middle square: far from the map origin 32-bit positions lose centimetres
      const origin = { x: (ci + 0.5) * squareM, y: focus.y, z: (cj + 0.5) * squareM };
      group.position.set(origin.x, origin.y, origin.z);
      for (const color of ['yellow', 'white'] as const) {
        let { positions, indices } = paintMesh(near[color], origin);
        if (color === 'white' && quads.length > 0) {
          // crosswalk bars and stop lines go in the white mesh too: still one draw call
          const q = quadMesh(quads, origin), n = positions.length / 3;
          const p2 = new Float32Array(positions.length + q.positions.length), i2 = new Uint32Array(indices.length + q.indices.length);
          p2.set(positions);
          p2.set(q.positions, positions.length);
          i2.set(indices);
          i2.set(q.indices.map((v) => v + n), indices.length);
          positions = p2;
          indices = i2;
        }
        const geo = new BufferGeometry();
        geo.setAttribute('position', new BufferAttribute(positions, 3));
        geo.setAttribute('normal', new BufferAttribute(new Float32Array(positions.length).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
        geo.setIndex(new BufferAttribute(indices, 1));
        meshes[color].geometry.dispose();
        meshes[color].geometry = geo;
        counts[color] = near[color].length + (color === 'white' ? quads.length : 0);
      }
    },
    count: () => ({ ...counts }),
    dispose() {
      for (const m of Object.values(meshes)) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
