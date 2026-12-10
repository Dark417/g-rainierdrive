// Background (Design Doc 4.6). P0 ships only the flat ground; it needs no three.js, so it also runs headless.
import type { Vec3 } from '../sim';

export interface Scenery {
  readonly object3d: unknown; // three.Object3D; null for the flat ground (the game draws it as a box)
  update(cameraPos: Vec3): void;
  heightAt(x: number, z: number): number | null; // null while tiles are not loaded
  setDetail(zone: 'fine' | 'medium' | 'coarse'): void;
  ready(): boolean;
}

export function createFlatScenery(): Scenery {
  return {
    object3d: null,
    update() {},
    heightAt: () => 0,
    setDetail() {},
    ready: () => true,
  };
}
