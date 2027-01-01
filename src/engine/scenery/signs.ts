// Tasks P3-4: 3D canvas-textured street & highway exit sign layer (only instantiates signs within 200 m of focus).
import {
  CanvasTexture,
  CylinderGeometry,
  Group,
  LinearFilter,
  Mesh,
  MeshLambertMaterial,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
} from 'three';
import { tagShadows } from '../render';
import type { Vec3 } from '../sim';

export interface SignSpec {
  id: string;
  kind: 'street' | 'exit';
  text: string;
  subtext?: string;
  x: number;
  y: number;
  z: number;
  heading: number;
}

export interface SignLayerHandle {
  readonly group: Group;
  /** `heading` (radians clockwise from -z) makes the nearest signs ahead of the focus grow so their text stays readable. */
  update(focus: Vec3, heading?: number): void;
  visibleTexts(): string[];
  dispose(): void;
}

const MAX_ACTIVE_SIGNS = 48;
const EVICT_MARGIN = 50;
/** Only this many signs ahead of the car are enlarged; every other sign keeps its real size. */
export const SCALED_SIGN_COUNT = 4;
/** Target on-screen height of the text row, at the reference view below (P3-4: readable out to 200 m). */
const TEXT_PX = 10;
const VIEW_PX = 720;
const VIEW_FOV_DEG = 60;
/** The text row is about 48 px of the 512 px wide texture. */
const TEXT_FRACTION = 48 / 512;

/** Projected height in px of the text row of a sign `widthM` wide, scaled by `scale`, seen from `distance` m. */
export function projectedTextPx(widthM: number, scale: number, distance: number): number {
  const pxPerM = VIEW_PX / (2 * distance * Math.tan((VIEW_FOV_DEG / 2) * Math.PI / 180));
  return widthM * scale * TEXT_FRACTION * pxPerM;
}

/** Scale (>= 1) that makes the text row `TEXT_PX` tall at `distance` m; real size when it is already tall enough. */
export function signScale(distance: number, widthM: number): number {
  if (distance <= 0) return 1;
  return Math.max(1, TEXT_PX / projectedTextPx(widthM, 1, distance));
}

/**
 * Per sign id, the scale of the `count` nearest signs strictly ahead of `focus` (dot product with the heading
 * direction > 0). Signs not in the result stay at scale 1.
 */
export function aheadSignScales(
  signs: readonly { id: string; kind: SignSpec['kind']; x: number; z: number }[],
  focus: { x: number; z: number },
  heading: number,
  count = SCALED_SIGN_COUNT,
): Map<string, number> {
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  const ahead: { id: string; kind: SignSpec['kind']; d: number }[] = [];
  for (const s of signs) {
    const ex = s.x - focus.x, ez = s.z - focus.z;
    if (ex * fx + ez * fz > 0) ahead.push({ id: s.id, kind: s.kind, d: Math.hypot(ex, ez) });
  }
  ahead.sort((a, b) => a.d - b.d);
  const out = new Map<string, number>();
  for (const a of ahead.slice(0, count)) out.set(a.id, signScale(a.d, signWidth(a.kind)));
  return out;
}

const signWidth = (kind: SignSpec['kind']): number => (kind === 'exit' ? 6.4 : 4.2);

function renderSignTexture(sign: SignSpec): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = sign.subtext ? 176 : 128;
  const ctx = canvas.getContext('2d')!;

  const isExit = sign.kind === 'exit';
  // Classic US MUTCD highway/street sign green with crisp white border
  ctx.fillStyle = isExit ? '#006b3f' : '#146b3a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const fitFont = (label: string, maxPx: number, weight: string): string => {
    let px = maxPx;
    ctx.font = `${weight} ${px}px sans-serif`;
    while (px > 20 && ctx.measureText(label).width > canvas.width - 48) {
      px -= 2;
      ctx.font = `${weight} ${px}px sans-serif`;
    }
    return ctx.font;
  };

  if (sign.subtext) {
    fitFont(sign.text, 48, '700');
    ctx.fillText(sign.text, canvas.width / 2, canvas.height * 0.34);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(36, canvas.height * 0.54, canvas.width - 72, 3);
    ctx.fillStyle = '#f2f7f4';
    fitFont(sign.subtext, 38, '600');
    ctx.fillText(sign.subtext, canvas.width / 2, canvas.height * 0.74);
  } else {
    fitFont(sign.text, 52, '700');
    ctx.fillText(sign.text, canvas.width / 2, canvas.height / 2);
  }

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

interface ActiveSignNode {
  spec: SignSpec;
  node: Group;
  tex: CanvasTexture;
  mat: SpriteMaterial;
  sprite: Sprite;
  postH: number;
  widthM: number;
  heightM: number;
}

/**
 * Builds a spatial-indexed 3D sign layer that only creates and shows signs within `radius` m (default 200 m) of `focus`.
 */
export function createSignLayer(signs: readonly SignSpec[], radius = 200): SignLayerHandle {
  const group = new Group();
  const cell = Math.max(50, radius);
  const grid = new Map<string, SignSpec[]>();
  for (const s of signs) {
    const key = `${Math.floor(s.x / cell)},${Math.floor(s.z / cell)}`;
    const list = grid.get(key);
    if (list) list.push(s); else grid.set(key, [s]);
  }

  const postGeo = new CylinderGeometry(0.08, 0.08, 1, 6);
  const postMat = new MeshLambertMaterial({ color: 0xb8c0c8 });
  const active = new Map<string, ActiveSignNode>();

  const buildNode = (spec: SignSpec): ActiveSignNode => {
    const isExit = spec.kind === 'exit';
    const postH = isExit ? 5.2 : 3.6;
    const widthM = signWidth(spec.kind);
    const heightM = spec.subtext ? widthM * (176 / 512) : widthM * (128 / 512);

    const node = new Group();
    node.position.set(spec.x, spec.y, spec.z);

    const post = new Mesh(postGeo, postMat);
    post.scale.set(1, postH, 1);
    post.position.y = postH / 2;
    node.add(post);

    const tex = renderSignTexture(spec);
    const mat = new SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new Sprite(mat);
    sprite.scale.set(widthM, heightM, 1);
    sprite.position.y = postH + heightM * 0.45;
    node.add(sprite);

    tagShadows(node);
    group.add(node);
    return { spec, node, tex, mat, sprite, postH, widthM, heightM };
  };

  const removeActive = (id: string): void => {
    const item = active.get(id);
    if (!item) return;
    group.remove(item.node);
    item.mat.dispose();
    item.tex.dispose();
    active.delete(id);
  };

  const r2 = radius * radius;
  const evict2 = (radius + EVICT_MARGIN) * (radius + EVICT_MARGIN);

  return {
    group,
    update(focus, heading) {
      const cx = Math.floor(focus.x / cell), cz = Math.floor(focus.z / cell);
      const near: { spec: SignSpec; d2: number }[] = [];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          for (const spec of grid.get(`${cx + dx},${cz + dz}`) ?? []) {
            const ex = spec.x - focus.x, ez = spec.z - focus.z;
            const d2 = ex * ex + ez * ez;
            if (d2 <= r2) near.push({ spec, d2 });
          }
        }
      }
      near.sort((a, b) => a.d2 - b.d2);
      const keep = new Set<string>();
      for (let i = 0; i < Math.min(near.length, MAX_ACTIVE_SIGNS); i++) {
        const spec = near[i].spec;
        keep.add(spec.id);
        if (!active.has(spec.id)) active.set(spec.id, buildNode(spec));
      }
      for (const [id, item] of active) {
        if (keep.has(id)) continue;
        const ex = item.spec.x - focus.x, ez = item.spec.z - focus.z;
        if (ex * ex + ez * ez > evict2 || active.size > MAX_ACTIVE_SIGNS) removeActive(id);
      }
      const scales = heading === undefined ? new Map<string, number>() : aheadSignScales(near.map((n) => n.spec), focus, heading);
      for (const item of active.values()) {
        const k = scales.get(item.spec.id) ?? 1;
        item.sprite.scale.set(item.widthM * k, item.heightM * k, 1);
        item.sprite.position.y = item.postH + item.heightM * k * 0.45;
      }
    },
    visibleTexts() {
      const texts: string[] = [];
      for (const item of active.values()) {
        texts.push(item.spec.subtext ? `${item.spec.text} & ${item.spec.subtext}` : item.spec.text);
      }
      return texts;
    },
    dispose() {
      for (const id of [...active.keys()]) removeActive(id);
      postGeo.dispose();
      postMat.dispose();
    },
  };
}
