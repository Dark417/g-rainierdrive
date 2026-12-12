// Tasks P3-5: 3D overhead landmark billboard labels visible when approaching Seattle landmarks (F6.5).
import { CanvasTexture, Group, LinearFilter, SRGBColorSpace, Sprite, SpriteMaterial } from 'three';
import type { Vec3 } from '../sim';

export interface LandmarkLabelItem {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  radiusM: number;
}

export interface LandmarkLabelLayer {
  readonly group: Group;
  update(focus: Vec3): void;
  dispose(): void;
}

function renderLandmarkLabelTexture(name: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  const r = 24;
  ctx.beginPath();
  ctx.moveTo(8 + r, 8);
  ctx.lineTo(canvas.width - 8 - r, 8);
  ctx.quadraticCurveTo(canvas.width - 8, 8, canvas.width - 8, 8 + r);
  ctx.lineTo(canvas.width - 8, canvas.height - 8 - r);
  ctx.quadraticCurveTo(canvas.width - 8, canvas.height - 8, canvas.width - 8 - r, canvas.height - 8);
  ctx.lineTo(8 + r, canvas.height - 8);
  ctx.quadraticCurveTo(8, canvas.height - 8, 8, canvas.height - 8 - r);
  ctx.lineTo(8, 8 + r);
  ctx.quadraticCurveTo(8, 8, 8 + r, 8);
  ctx.closePath();

  ctx.fillStyle = 'rgba(14, 22, 36, 0.88)';
  ctx.fill();
  ctx.strokeStyle = '#4fc3f7';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let px = 46;
  ctx.font = `700 ${px}px sans-serif`;
  while (px > 22 && ctx.measureText(name).width > canvas.width - 56) {
    px -= 2;
    ctx.font = `700 ${px}px sans-serif`;
  }
  ctx.fillText(name, canvas.width / 2, canvas.height / 2);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Creates a group of overhead landmark name sprites that appear within each landmark's `radiusM` and scale with distance. */
export function createLandmarkLabelLayer(items: readonly LandmarkLabelItem[]): LandmarkLabelLayer {
  const group = new Group();
  const entries = items.map((item) => {
    const tex = renderLandmarkLabelTexture(item.name);
    const mat = new SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new Sprite(mat);
    sprite.position.set(item.x, item.y, item.z);
    sprite.visible = false;
    group.add(sprite);
    return { item, sprite, tex, mat };
  });

  return {
    group,
    update(focus) {
      for (const e of entries) {
        const dist = Math.hypot(e.item.x - focus.x, e.item.z - focus.z);
        const visible = dist <= e.item.radiusM;
        e.sprite.visible = visible;
        if (visible) {
          const w = Math.max(18, Math.min(72, dist * 0.085 + 14));
          e.sprite.scale.set(w, w * (112 / 512), 1);
        }
      }
    },
    dispose() {
      for (const e of entries) {
        group.remove(e.sprite);
        e.mat.dispose();
        e.tex.dispose();
      }
    },
  };
}
