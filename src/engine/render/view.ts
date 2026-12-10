// The three.js renderer, lights and the chase camera.
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  CanvasTexture,
  MeshBasicMaterial,
  PlaneGeometry,
  RepeatWrapping,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import type { Vec3, Pose } from '../sim';
import type { VehicleState } from '../vehicle';
import { createChaseCamera, type ChaseCameraConfig } from './chase-camera';

export interface BoxSpec {
  center: Vec3;
  halfExtents: Vec3;
  rotationY?: number;
  color: number;
  /** Draw a grid of about 2 m cells on the top face (the ground). */
  grid?: boolean;
  /** Colour of a block on the nose (-z face); lets you see which way a box faces. */
  marker?: number;
}

export interface BoxHandle {
  setPose(pose: Pose): void;
  remove(): void;
}

/** What a scene may ask of the picture. The game layer sees only this, never three. */
export interface SceneView {
  addBox(spec: BoxSpec): BoxHandle;
}

export interface View extends SceneView {
  /** Advance the chase camera by `dt` seconds toward `target`. */
  follow(target: VehicleState, dt: number): void;
  /** Mouse orbit: rotate the camera around the car by `deltaYaw` radians and raise it by `deltaPitch` radians (0, 0 = held, keeps it from recentring). */
  orbit(deltaYaw: number, deltaPitch?: number): void;
  render(): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

/** A repeating texture with a light line along two edges of each cell; `cells` = how many times it repeats across the plane. */
function gridTexture(cells: number, anisotropy: number): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(166,199,154,1)';
  g.fillRect(0, 0, 64, 2);
  g.fillRect(0, 0, 2, 64);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(cells, cells);
  t.anisotropy = anisotropy;
  return t;
}

export function createView(canvas: HTMLCanvasElement, cameraConfig: ChaseCameraConfig): View {
  // preserveDrawingBuffer: the F9 report reads the canvas back.
  const renderer = new WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatio());
  const scene = new Scene();
  scene.background = new Color(0x9ec5e8);
  scene.add(new AmbientLight(0xffffff, 0.7));
  const sun = new DirectionalLight(0xffffff, 1.2);
  sun.position.set(50, 100, 30);
  scene.add(sun);
  const chase = createChaseCamera(cameraConfig);
  const camera = chase.camera as PerspectiveCamera;

  return {
    addBox({ center, halfExtents: h, rotationY = 0, color, grid, marker }) {
      const root = new Object3D();
      root.position.set(center.x, center.y, center.z);
      root.rotation.y = rotationY;
      const mat = new MeshLambertMaterial({ color });
      const geo = new BoxGeometry(h.x * 2, h.y * 2, h.z * 2);
      root.add(new Mesh(geo, mat));
      const extra: { dispose(): void }[] = [geo, mat];
      if (grid) {
        // A textured plane rather than GridHelper: long line segments crossing the camera are dropped by some software rasterisers.
        const cells = Math.max(1, Math.round((h.x * 2) / 2));
        const tex = gridTexture(cells, renderer.capabilities.getMaxAnisotropy());
        const pg = new PlaneGeometry(h.x * 2, h.z * 2);
        const pm = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
        const plane = new Mesh(pg, pm);
        plane.rotation.x = -Math.PI / 2;
        plane.position.y = h.y + 0.02;
        root.add(plane);
        extra.push(pg, pm, tex);
      }
      if (marker !== undefined) {
        const mg = new BoxGeometry(h.x * 1.2, h.y * 0.5, h.z * 0.3);
        const mm = new MeshLambertMaterial({ color: marker });
        const m = new Mesh(mg, mm);
        m.position.set(0, h.y * 0.8, -h.z * 0.85);
        root.add(m);
        extra.push(mg, mm);
      }
      scene.add(root);
      return {
        setPose(pose) {
          root.position.set(pose.position.x, pose.position.y, pose.position.z);
          root.quaternion.set(pose.rotation.x, pose.rotation.y, pose.rotation.z, pose.rotation.w);
        },
        remove() {
          scene.remove(root);
          for (const e of extra) e.dispose();
        },
      };
    },
    follow(target, dt) {
      chase.update(target, dt);
    },
    orbit(deltaYaw, deltaPitch = 0) {
      chase.orbit(deltaYaw, deltaPitch);
    },
    render() {
      renderer.render(scene, camera);
    },
    resize(width, height) {
      renderer.setPixelRatio(pixelRatio());
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    dispose() {
      renderer.dispose();
    },
  };
}
