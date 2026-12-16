// P12-F4-T2: haze that lies low. Thin flat sheets at fixed heights: seen from above, a valley is under all of them and a
// ridge under few, so valleys are pale and ridges clear. One draw call, no change to any other material.
import { CircleGeometry, InstancedMesh, Matrix4, MeshLambertMaterial } from 'three';
import type { Vec3 } from '../sim';

/** Heights (m above the sea) of the sheets. */
export const HAZE_HEIGHTS = [100, 250, 400, 550, 700, 850, 1000, 1200, 1400, 1600] as const;
const RADIUS = 60_000; // m; beyond it only the silhouettes of the backdrop are drawn
const OPACITY = 0.035; // of one sheet: so faint that its edge on a slope does not show

export interface ValleyHaze {
  readonly mesh: InstancedMesh;
  /** Follows the player over the land (world metres). */
  update(focus: Vec3): void;
  dispose(): void;
}

export function createValleyHaze(): ValleyHaze {
  const geo = new CircleGeometry(RADIUS, 48).rotateX(-Math.PI / 2); // faces up: from below (on a road) there is nothing
  const material = new MeshLambertMaterial({ color: 0xdfe8f0, transparent: true, opacity: OPACITY, depthWrite: false }); // lit: dark at night
  const mesh = new InstancedMesh(geo, material, HAZE_HEIGHTS.length);
  mesh.name = 'valley haze';
  mesh.frustumCulled = false;
  const m = new Matrix4();
  HAZE_HEIGHTS.forEach((y, i) => mesh.setMatrixAt(i, m.makeTranslation(0, y, 0))); // lowest first: drawn in this order
  return {
    mesh,
    update(focus) {
      mesh.position.set(focus.x, 0, focus.z);
    },
    dispose() {
      geo.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
