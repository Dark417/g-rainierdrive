// P12-F3: the wing over the pilot: a curved canopy and its lines. It leans with the turn, around the pilot.
import { BufferAttribute, BufferGeometry, DoubleSide, LineBasicMaterial, LineSegments, Mesh, MeshLambertMaterial, Object3D } from 'three';
import type { Pose } from '../sim';

export interface ParagliderMesh {
  root: Object3D;
  /** `lean` in radians, positive = to the right. */
  setPose(pose: Pose, lean: number): void;
  dispose(): void;
}

const LINE_M = 7; // pilot to the middle of the canopy
const SPAN = 9; // m, tip to tip along the arc
const CHORD = 2.4;
const CELLS = 12;

export function createParagliderMesh(color = 0xe8622c): ParagliderMesh {
  const root = new Object3D(), tilt = new Object3D();
  root.add(tilt);
  const pos: number[] = [], idx: number[] = [], lines: number[] = [];
  for (let i = 0; i <= CELLS; i++) {
    const a = ((i / CELLS - 0.5) * SPAN) / LINE_M, x = Math.sin(a) * LINE_M, y = Math.cos(a) * LINE_M;
    const half = (CHORD / 2) * Math.sqrt(1 - ((i / CELLS - 0.5) * 1.8) ** 2); // narrower to the tips
    pos.push(x, y - 0.1, -half, x, y + 0.2, -half / 3, x, y, half);
    if (i % 2 === 0) lines.push(Math.sign(x) * 0.25, 0.4, 0, x, y - 0.05, 0);
    if (i === CELLS) break;
    const k = i * 3;
    for (const r of [k, k + 1]) idx.push(r, r + 1, r + 3, r + 3, r + 1, r + 4);
  }
  const canopy = new BufferGeometry();
  canopy.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  canopy.setIndex(idx);
  canopy.computeVertexNormals();
  const cords = new BufferGeometry();
  cords.setAttribute('position', new BufferAttribute(new Float32Array(lines), 3));
  const cloth = new MeshLambertMaterial({ color, side: DoubleSide }), cord = new LineBasicMaterial({ color: 0x30343a });
  tilt.add(new Mesh(canopy, cloth), new LineSegments(cords, cord));
  return {
    root,
    setPose(pose, lean) {
      root.position.set(pose.position.x, pose.position.y, pose.position.z);
      root.quaternion.set(pose.rotation.x, pose.rotation.y, pose.rotation.z, pose.rotation.w);
      tilt.rotation.z = -lean;
    },
    dispose() {
      canopy.dispose();
      cords.dispose();
      cloth.dispose();
      cord.dispose();
    },
  };
}
