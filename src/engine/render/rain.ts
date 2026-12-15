// Tasks P10-F3-T2: falling rain around the camera. One LineSegments whose pattern repeats every TILE metres, so it can
// follow the camera in whole tiles and still stand still over the ground while the car drives through it.
import { BufferAttribute, BufferGeometry, LineBasicMaterial, LineSegments } from 'three';
import { createRng } from '../core';

const TILE = 16; // m
const REACH = 1; // tiles on each side of the camera's
const HEIGHT = 14; // m of the repeating pattern
const DROPS = 110; // per tile and HEIGHT
const SPEED = 11; // m/s
const STREAK = 0.45; // m

export interface Rain {
  readonly object3d: LineSegments;
  /** `camera` in the frame the object is drawn in. */
  update(dt: number, camera: { x: number; y: number; z: number }): void;
}

export function createRain(random: () => number = createRng(1)): Rain {
  const pos: number[] = [];
  for (let k = 0; k < DROPS; k++) {
    const x = random() * TILE, y = random() * HEIGHT, z = random() * TILE;
    for (let i = -REACH; i <= REACH; i++) {
      for (let j = -REACH; j <= REACH; j++) {
        for (const layer of [-1, 0, 1]) {
          const px = x + i * TILE, py = y + layer * HEIGHT, pz = z + j * TILE;
          pos.push(px, py, pz, px, py + STREAK, pz);
        }
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  const lines = new LineSegments(geo, new LineBasicMaterial({ color: 0xaebccb, transparent: true, opacity: 0.38, depthWrite: false }));
  lines.name = 'rain';
  lines.frustumCulled = false;
  lines.visible = false;
  let fallen = 0;
  return {
    object3d: lines,
    update(dt, camera) {
      if (!lines.visible) return;
      fallen = (fallen + SPEED * dt) % HEIGHT;
      // the pattern spans y -HEIGHT to 2 HEIGHT, so there is always rain a full period above and below the camera; `fallen` moves it down by less than one period
      const wrap = (v: number, size: number): number => Math.floor(v / size) * size;
      const y = wrap(camera.y + fallen, HEIGHT) - fallen;
      lines.position.set(wrap(camera.x, TILE), y, wrap(camera.z, TILE));
    },
  };
}
