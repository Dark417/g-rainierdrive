// The three.js renderer, lights and the chase camera.
import {
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  DepthFormat,
  DepthTexture,
  DoubleSide,
  FloatType,
  Fog,
  GreaterDepth,
  HalfFloatType,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  NeutralToneMapping,
  PCFShadowMap,
  PCFSoftShadowMap,
  ShapeUtils,
  Vector2,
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
  Quaternion,
  Scene,
  SpotLight,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { Vec3, Pose } from '../sim';
import type { VehicleState } from '../vehicle';
import { createCarMesh, type CarAppearance, type CarMesh, type CarMeshSpec } from './car-mesh';
import { createChaseCamera, type ChaseCameraConfig } from './chase-camera';
import { createRain } from './rain';

/** The headlight's place ahead of and above the car's centre and how far ahead it aims (m), and its strength. */
const HEADLIGHT = { ahead: 2, up: 2.2, aim: 26, candela: 700 };
/** Detail Plan S1: single directional shadow map following the car within 150 m. */
const SHADOW_RANGE = 150;
const SHADOW_DIST = 400;
/** GTAO fades smoothly to 1.0 over this view-space distance (m) so distant fog and mountains stay untouched. */
const GTAO_FADE_START_M = 100;
const GTAO_FADE_END_M = 180;

/** Detects software WebGL rasterisers (SwiftShader, llvmpipe) to skip heavy post-processing/shadow passes by default. */
function isSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String((ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null) ?? gl.getParameter(gl.RENDERER) ?? '');
  return /swiftshader|llvmpipe|softpipe|basic render driver|software/i.test(name);
}

/** Checks whether WebGL2 can render into an RGBA16F (HalfFloatType) colour attachment. */
function hasRenderableHalfFloat(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  return Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
}

export interface ViewOptions {
  /** Force the full S1 pipeline (shadows, GTAO, MSAA) even on software WebGL (used by lighting tests under SwiftShader). */
  fullLight?: boolean;
}

export interface ViewRenderInfo {
  softwareGl: boolean;
  fullLight: boolean;
  composer: boolean;
  reversedDepth: boolean;
  logarithmicDepth: boolean;
  shadows: boolean;
  gtao: boolean;
  gtaoEnabled: boolean;
  msaaSamples: number;
}

export interface BoxSpec {
  center: Vec3;
  halfExtents: Vec3;
  rotationY?: number;
  color: number;
  /** Draw a grid of about 2 m cells on the top face (the ground). */
  grid?: boolean;
  /** Colour of a block on the nose (-z face); lets you see which way a box faces. */
  marker?: number;
  /** Second pass with inverted depth test (GreaterDepth) so the box stays visible as a silhouette when occluded (P2-12). */
  occludedSilhouette?: { color: number; opacity?: number };
}

export interface CarHandle {
  setPose(pose: Pose): void;
  /** The see-through pass on (default) or off. */
  setSilhouette?(on: boolean): void;
  setAppearance(a: CarAppearance): void;
  remove(): void;
}

export interface BoxHandle {
  setPose(pose: Pose): void;
  remove(): void;
}

/** What a scene may ask of the picture. The game layer sees only this, never three. */
export interface SceneView {
  addBox(spec: BoxSpec): BoxHandle;
  /** A compound low-poly car whose body, size and colour can be swapped (P5-2). */
  addCar(spec: CarMeshSpec): CarHandle;
  /** Flat filled polygons at height `y`, as ONE mesh. Each polygon = [outer ring, ...holes]; points use x and z. */
  addPolygons(polygons: Vec3[][][], opts: { color: number; y: number }): void;
  /** Line segments `x1, z1, x2, z2, ...` at height `y`, as ONE LineSegments. */
  addLines(segments: Float32Array, opts: { color: number; y: number }): void;
  /** Linear fog in the sky colour from `near` to `far` metres; far geometry fades out before the far plane. */
  setFog(near: number, far: number): void;
  /** Triangles `positions` (x, y, z) / `indices` as ONE mesh (Tasks P2-4: the road surface); `uvs` + `texture` (an image or canvas) map a picture on it. */
  addMesh(positions: Float32Array, indices: Uint32Array, opts: { color: number; uvs?: Float32Array; texture?: unknown }): void;
  /** Line segments `x1, y1, z1, x2, y2, z2, ...` as ONE LineSegments. */
  addLines3d(segments: Float32Array, opts: { color: number }): void;
  /**
   * Adds a three.js Object3D (a `Scenery.object3d`) to the picture (automatically shifted by `-origin`). In it,
   * `userData.daylight = 'sky'` marks an unlit mesh that takes the sky's light, `userData.clearOnly` one that rain and fog hide,
   * `userData.overcast` ({ value }) is set to 1 in rain and fog and to 0 otherwise (for things that take fog only then), `userData.shownWith`
   * ('lamps' or 'streetLights') one that shows only while those are on.
   */
  attach(object3d: unknown): void;
  /** Sets the floating render origin (P6-3, D6): world-space attached objects, camera target, and projection shift by `-origin`. */
  setOrigin?(origin: Vec3): void;
  /** Adds a removable origin-local triangle mesh (used by 2 km road chunks, P6-3). */
  addRemovableMesh?(positions: Float32Array, indices: Uint32Array, opts: { color: number }): { remove(): void };
  /** Adds removable origin-local 3D line segments (used by 2 km road chunks, P6-3). */
  addRemovableLines3d?(segments: Float32Array, opts: { color: number }): { remove(): void };
}

/** Light, sky and fog of one moment (P10-F3). Colours are linear RGB, 0..1. */
export interface ViewEnvironment {
  ambient: { color: [number, number, number]; intensity: number };
  /** Sun or moon; `direction` is a unit vector toward it. */
  sun: { color: [number, number, number]; intensity: number; direction: Vec3 };
  /** Multiplies the noon colours of the sky, the water and the fog. */
  sky: [number, number, number];
  /** Multiplies the colour of things no light reaches (painted road lines). */
  unlit: number;
  /** Rain or fog: one flat sky colour instead of the dome, and fog from `near` to `far` metres; silhouettes of mountains are not drawn, far terrain takes the fog. */
  overcast: { color: [number, number, number]; near: number; far: number } | null;
  /** Headlights and tail lamps are on. */
  lamps: boolean;
  streetLights: boolean;
  rain: boolean;
}

export interface View extends SceneView {
  /** Sets the light, sky and fog; before the first call the picture is a clear noon. */
  setEnvironment(e: ViewEnvironment): void;
  /** Advance the chase camera by `dt` seconds toward `target`. The headlight shines from there, or from `lampsAt` (the car left behind). */
  follow(target: VehicleState, dt: number, lampsAt?: Pose): void;
  /** Other camera distances, for another kind of target (P11: a person); the camera glides there. */
  useCamera(config: ChaseCameraConfig): void;
  /** The way the camera looks on the map, radians clockwise from north. */
  lookHeading(): number;
  /** Mouse orbit: rotate the camera around the car by `deltaYaw` radians and raise it by `deltaPitch` radians (0, 0 = held, keeps it from recentring). */
  orbit(deltaYaw: number, deltaPitch?: number): void;
  /** Wheel zoom: positive zooms out toward city overview, negative zooms closer to the car (P3-1). */
  zoom(delta: number): void;
  /** Current chase camera zoom multiplier (1 = default). */
  cameraZoom(): number;
  /** The camera jumps behind the car on the next follow() instead of gliding from the old place. */
  snapCamera(): void;
  /** Current world-space position of the camera. */
  cameraPos(): Vec3;
  /** Projects a world-space point (m) to CSS canvas pixels; `visible` = in front of camera and inside viewport. */
  project(worldPos: Vec3): { x: number; y: number; visible: boolean };
  /** Active renderer capabilities and S1 lighting passes (diagnostics and tests). */
  renderInfo?(): ViewRenderInfo;
  /** Toggle GTAO ambient occlusion pass on/off without moving the camera (tests and diagnostics). */
  setGtao?(on: boolean): void;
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

/** Flat decal surface: pulled toward the camera in the depth buffer so it does not fight the ground under it. */
export function createRoadMaterial(color: number): MeshLambertMaterial {
  return new MeshLambertMaterial({ color, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -1 });
}

export function createView(canvas: HTMLCanvasElement, cameraConfig: ChaseCameraConfig, opts?: ViewOptions): View {
  // Probe the WebGL2 renderer string and half-float colour target support before constructing WebGLRenderer so
  // software rasterisers (SwiftShader, llvmpipe) or contexts without renderable RGBA16F fall back to the direct
  // render path with logarithmicDepthBuffer on the 24-bit default depth buffer.
  const probedGl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false, stencil: false });
  const probedSw = probedGl ? isSoftwareGl(probedGl) : false;
  const probedHalfFloat = probedGl ? hasRenderableHalfFloat(probedGl) : false;
  const wantFullLight = !probedSw || opts?.fullLight === true;
  const wantComposer = wantFullLight && probedHalfFloat;
  // preserveDrawingBuffer: the F9 report reads the canvas back.
  // reversedDepthBuffer keeps early-Z tests and full precision across 0.2 m..220 km when paired with Float32 composer
  // depth and EXT_clip_control, falling back to logarithmicDepthBuffer otherwise (and on the direct render path).
  const renderer = new WebGLRenderer({
    canvas,
    context: probedGl ?? undefined,
    antialias: false,
    preserveDrawingBuffer: true,
    reversedDepthBuffer: wantComposer,
    logarithmicDepthBuffer: true,
  });
  const gl = renderer.getContext();
  const sw = probedGl ? probedSw : isSoftwareGl(gl);
  const halfFloatTarget = probedGl ? probedHalfFloat : hasRenderableHalfFloat(gl);
  const useFullLight = !sw || opts?.fullLight === true;
  const useComposer = useFullLight && halfFloatTarget;
  const shadowMapSize = sw ? 512 : 2048;
  const gtaoScale = sw ? 0.25 : 0.5;
  renderer.shadowMap.enabled = useFullLight;
  if (useFullLight) renderer.shadowMap.type = sw ? PCFShadowMap : PCFSoftShadowMap;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.12;
  const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatio());
  const scene = new Scene();
  const SKY = 0x9ec5e8;
  scene.background = new Color(SKY);
  const ambient = new AmbientLight(0xffffff, 0.7);
  scene.add(ambient);
  const sunDir = new Vector3(50, 100, 30).normalize();
  const sun = new DirectionalLight(0xffffff, 1.2);
  sun.castShadow = useFullLight;
  if (useFullLight) {
    sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    sun.shadow.camera.left = -SHADOW_RANGE;
    sun.shadow.camera.right = SHADOW_RANGE;
    sun.shadow.camera.top = SHADOW_RANGE;
    sun.shadow.camera.bottom = -SHADOW_RANGE;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = SHADOW_DIST * 2 + 100;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.08;
  }
  sun.position.copy(sunDir).multiplyScalar(SHADOW_DIST);
  scene.add(sun, sun.target);
  const chase = createChaseCamera(cameraConfig);
  const camera = chase.camera as PerspectiveCamera;
  const worldGroup = new Object3D();
  scene.add(worldGroup);
  let origin: Vec3 = { x: 0, y: 0, z: 0 };

  const lastFocus = new Vector3();
  const shadowRight = new Vector3();
  const shadowUp = new Vector3();
  const worldUp = new Vector3(0, 1, 0);
  const updateSunShadow = (fx: number, fy: number, fz: number): void => {
    lastFocus.set(fx, fy, fz);
    if (!useFullLight) return;
    shadowRight.crossVectors(worldUp, sunDir);
    if (shadowRight.lengthSq() < 1e-6) shadowRight.set(1, 0, 0);
    else shadowRight.normalize();
    shadowUp.crossVectors(sunDir, shadowRight).normalize();
    const texel = (2 * SHADOW_RANGE) / shadowMapSize;
    const rx = Math.round(lastFocus.dot(shadowRight) / texel) * texel;
    const ry = Math.round(lastFocus.dot(shadowUp) / texel) * texel;
    const rz = lastFocus.dot(sunDir);
    sun.target.position
      .set(0, 0, 0)
      .addScaledVector(shadowRight, rx)
      .addScaledVector(shadowUp, ry)
      .addScaledVector(sunDir, rz);
    sun.position.copy(sun.target.position).addScaledVector(sunDir, SHADOW_DIST);
    sun.target.updateMatrixWorld();
  };
  updateSunShadow(0, 0, 0);

  // Post-processing pipeline (Detail Plan S1): MSAA with Float32 reversed depth -> GTAO (reusing scene depth) -> OutputPass (NeutralToneMapping).
  // Skipped on software WebGL by default or when RGBA16F colour targets are unsupported (direct renderer.render with NeutralToneMapping).
  const hasFloatMsaa = Boolean(gl.getExtension('EXT_color_buffer_float'));
  const msaaSamples = useComposer && hasFloatMsaa ? Math.min(sw ? 2 : 4, renderer.capabilities.maxSamples || 0) : 0;
  let composer: EffectComposer | null = null;
  let gtaoPass: GTAOPass | null = null;
  let outputPass: OutputPass | null = null;
  if (useComposer) {
    const makeComposerTarget = (): WebGLRenderTarget => {
      const depth = new DepthTexture(1, 1);
      depth.format = DepthFormat;
      depth.type = FloatType;
      return new WebGLRenderTarget(1, 1, {
        type: HalfFloatType,
        samples: msaaSamples,
        stencilBuffer: false,
        depthTexture: depth,
        resolveDepthBuffer: true,
        storeMultisampledDepthBuffer: true,
      });
    };
    composer = new EffectComposer(renderer, makeComposerTarget());
    composer.renderTarget2.dispose();
    composer.renderTarget2 = makeComposerTarget();
    composer.readBuffer = composer.renderTarget2;
    composer.addPass(new RenderPass(scene, camera));

    const useGtao = renderer.capabilities.reversedDepthBuffer;
    gtaoPass = useGtao ? new GTAOPass(scene, camera, 1, 1) : null;
    if (gtaoPass && composer.renderTarget1.depthTexture) {
      gtaoPass.output = GTAOPass.OUTPUT.Default;
      gtaoPass.blendIntensity = 0.65;
      // Fade GTAO smoothly to 1.0 past GTAO_FADE_START_M..GTAO_FADE_END_M and skip distant pixels (> GTAO_FADE_END_M),
      // keeping distant fog and far mountains untouched while saving GPU work.
      gtaoPass.gtaoMaterial.fragmentShader = gtaoPass.gtaoMaterial.fragmentShader
        .replace(
          'vec3 viewPos = getViewPosition(vUv, depth);',
          `vec3 viewPos = getViewPosition(vUv, depth);\n\t\t\tif (-viewPos.z > ${GTAO_FADE_END_M}.0) { discard; return; }`,
        )
        .replace(
          'gl_FragColor = FRAGMENT_OUTPUT;',
          `ao = mix(ao, 1.0, smoothstep(${GTAO_FADE_START_M}.0, ${GTAO_FADE_END_M}.0, -viewPos.z));\n\t\t\tgl_FragColor = FRAGMENT_OUTPUT;`,
        );
      gtaoPass.updateGtaoMaterial({
        radius: 1.8,
        distanceExponent: 1.6,
        thickness: 2.0,
        distanceFallOff: 1.0,
        scale: 1.1,
        samples: sw ? 8 : 12,
        screenSpaceRadius: false,
      });
      gtaoPass.updatePdMaterial({
        lumaPhi: 10,
        depthPhi: 2,
        normalPhi: 3,
        radius: sw ? 3 : 5,
        rings: 2,
        samples: sw ? 4 : 8,
      });
      gtaoPass.setGBuffer(composer.renderTarget1.depthTexture);
      const gt = gtaoPass as unknown as { normalRenderTarget?: WebGLRenderTarget };
      gt.normalRenderTarget?.dispose();
      gt.normalRenderTarget = undefined;
      const origGtaoRender = gtaoPass.render.bind(gtaoPass);
      gtaoPass.render = (r, wb, rb, dt, mask) => {
        if (rb.depthTexture) {
          gtaoPass!.gtaoMaterial.uniforms.tDepth.value = rb.depthTexture;
          gtaoPass!.pdMaterial.uniforms.tDepth.value = rb.depthTexture;
        }
        origGtaoRender(r, wb, rb, dt, mask);
      };
      composer.addPass(gtaoPass);
    }
    outputPass = new OutputPass();
    composer.addPass(outputPass);
  }

  /** Tags newly added opaque lit meshes for shadows (terrain & flat road chunks receive only; objects cast and receive). */
  const syncShadows = (obj: Object3D): void => {
    if ((obj as Mesh).isMesh && !obj.userData.__shadowTagged) {
      obj.userData.__shadowTagged = true;
      const mesh = obj as Mesh;
      const mat = mesh.material as (MeshLambertMaterial & { isMeshBasicMaterial?: boolean }) | undefined;
      if (mat && !Array.isArray(mat) && !mat.isMeshBasicMaterial && !mat.transparent) {
        mesh.receiveShadow = true;
        if (!mesh.userData.__noCastShadow) {
          const isInstanced = (mesh as InstancedMesh).isInstancedMesh === true;
          if (!isInstanced && !mat.vertexColors && mat.userData?.clip !== undefined) {
            mesh.castShadow = false;
          } else if (!isInstanced && !mat.vertexColors && mat.map !== null) {
            if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
            mesh.castShadow = (mesh.geometry.boundingSphere?.radius ?? 0) <= 50;
          } else {
            mesh.castShadow = true;
          }
        }
      }
    }
    const ch = obj.children;
    for (let i = 0; i < ch.length; i++) syncShadows(ch[i]);
  };

  // The followed car's headlight: one spot for both lamps. It shines from above the bonnet, because at lamp height a flat
  // road is lit at a grazing angle and stays dark. Hidden by day: a light in the scene costs every lit pixel.
  const headlight = new SpotLight(0xfff0d0, 0, 90, 0.46, 0.7, 1.35);
  headlight.visible = false;
  scene.add(headlight, headlight.target);
  const forward = new Vector3();
  const aimHeadlight = (pose: Pose): void => {
    const { position: p, rotation: q } = pose;
    forward.set(0, 0, -1).applyQuaternion(headlightTurn.set(q.x, q.y, q.z, q.w));
    headlight.position.set(p.x + forward.x * HEADLIGHT.ahead, p.y + HEADLIGHT.up, p.z + forward.z * HEADLIGHT.ahead);
    headlight.target.position.set(p.x + forward.x * HEADLIGHT.aim, p.y + forward.y * HEADLIGHT.aim - 0.9, p.z + forward.z * HEADLIGHT.aim);
  };
  const headlightTurn = new Quaternion();
  const rain = createRain();
  scene.add(rain.object3d);

  // Unlit things the environment has to dim by itself, with their noon colour.
  let env: ViewEnvironment | null = null;
  let baseFog: { near: number; far: number } | null = null;
  const lineMats = new Map<LineBasicMaterial, Color>();
  const skyMats = new Map<MeshBasicMaterial, Color>();
  const clearOnly: Object3D[] = [];
  const overcasts: { value: number }[] = [];
  const lit: { obj: Object3D; by: 'lamps' | 'streetLights' }[] = [];
  const cars = new Set<CarMesh>();
  const lineMaterial = (color: number): LineBasicMaterial => {
    const mat = new LineBasicMaterial({ color });
    lineMats.set(mat, mat.color.clone());
    if (env) mat.color.multiplyScalar(env.unlit);
    return mat;
  };
  const applySky = (): void => {
    const o = env?.overcast ?? null;
    const sky = (scene.background as Color).setHex(SKY);
    if (o) sky.setRGB(...o.color);
    else if (env) sky.multiply(new Color(...env.sky));
    for (const [mat, base] of skyMats) {
      mat.color.copy(base);
      if (env) mat.color.multiply(new Color(...env.sky));
    }
    for (const obj of clearOnly) obj.visible = !o;
    for (const u of overcasts) u.value = o ? 1 : 0;
    for (const { obj, by } of lit) obj.visible = env?.[by] ?? false;
    const near = Math.min(baseFog?.near ?? Infinity, o?.near ?? Infinity);
    const far = Math.min(baseFog?.far ?? Infinity, o?.far ?? Infinity);
    if (far === Infinity) return;
    if (scene.fog) {
      (scene.fog as Fog).color.copy(sky);
      (scene.fog as Fog).near = near;
      (scene.fog as Fog).far = far;
    } else scene.fog = new Fog(sky.getHex(), near, far);
  };

  return {
    setEnvironment(e) {
      env = e;
      ambient.color.setRGB(...e.ambient.color);
      ambient.intensity = e.ambient.intensity;
      sun.color.setRGB(...e.sun.color);
      sun.intensity = e.sun.intensity;
      sunDir.set(e.sun.direction.x, e.sun.direction.y, e.sun.direction.z).normalize();
      sun.castShadow = useFullLight && e.sun.intensity > 0.2 && e.overcast === null;
      if (useFullLight) updateSunShadow(lastFocus.x, lastFocus.y, lastFocus.z);
      else sun.position.copy(sunDir).multiplyScalar(SHADOW_DIST);
      for (const [mat, base] of lineMats) mat.color.copy(base).multiplyScalar(e.unlit);
      headlight.visible = e.lamps;
      headlight.intensity = HEADLIGHT.candela * (1 - 0.8 * e.unlit); // by day (rain, fog) hardly more than the daylight
      for (const car of cars) car.setLamps(e.lamps);
      rain.object3d.visible = e.rain;
      applySky();
    },
    addBox({ center, halfExtents: h, rotationY = 0, color, grid, marker, occludedSilhouette }) {
      const root = new Object3D();
      root.position.set(center.x, center.y, center.z);
      root.rotation.y = rotationY;
      const mat = new MeshLambertMaterial({ color });
      const geo = new BoxGeometry(h.x * 2, h.y * 2, h.z * 2);
      root.add(new Mesh(geo, mat));
      const extra: { dispose(): void }[] = [geo, mat];
      if (occludedSilhouette) {
        const sm = new MeshBasicMaterial({
          color: occludedSilhouette.color,
          transparent: true,
          opacity: occludedSilhouette.opacity ?? 0.75,
          depthTest: true,
          depthFunc: GreaterDepth,
          depthWrite: false,
        });
        const sil = new Mesh(geo, sm);
        sil.scale.setScalar(1.02);
        sil.renderOrder = 20;
        root.add(sil);
        extra.push(sm);
      }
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
        const mm = new MeshLambertMaterial(
          occludedSilhouette ? { color: marker, transparent: true, opacity: 1, depthWrite: false } : { color: marker },
        );
        const m = new Mesh(mg, mm);
        m.position.set(0, h.y * 0.8, -h.z * 0.85);
        m.renderOrder = 21;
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
    addCar(spec) {
      const car = createCarMesh(spec);
      scene.add(car.root);
      cars.add(car);
      car.setLamps(env?.lamps ?? false);
      return {
        setPose: car.setPose,
        setAppearance: car.setAppearance,
        setSilhouette: car.setSilhouette,
        remove() {
          scene.remove(car.root);
          cars.delete(car);
          car.dispose();
        },
      };
    },
    addPolygons(polygons, { color, y }) {
      const pos: number[] = [];
      const index: number[] = [];
      for (const poly of polygons) {
        const rings = poly.map((r) => r.map((p) => new Vector2(p.x, p.z)));
        const base = pos.length / 3;
        const tris = ShapeUtils.triangulateShape(rings[0], rings.slice(1)); // may reverse rings in place; read them after
        for (const r of rings) for (const v of r) pos.push(v.x, y, v.y);
        for (const t of tris) index.push(base + t[0], base + t[2], base + t[1]); // (x, z) is mirrored seen from above: flip to face up
      }
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      const normals = new Float32Array(pos.length);
      for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
      geo.setAttribute('normal', new BufferAttribute(normals, 3));
      geo.setIndex(new BufferAttribute(new Uint32Array(index), 1));
      const mesh = new Mesh(geo, createRoadMaterial(color));
      mesh.userData.__noCastShadow = true;
      scene.add(mesh);
    },
    addLines(segments, { color, y }) {
      const pos = new Float32Array((segments.length / 4) * 6);
      for (let i = 0, j = 0; i < segments.length; i += 4, j += 6) {
        pos[j] = segments[i]; pos[j + 1] = y; pos[j + 2] = segments[i + 1];
        pos[j + 3] = segments[i + 2]; pos[j + 4] = y; pos[j + 5] = segments[i + 3];
      }
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(pos, 3));
      scene.add(new LineSegments(geo, lineMaterial(color)));
    },
    setFog(near, far) {
      baseFog = { near, far };
      applySky();
    },
    addMesh(positions, indices, { color, uvs, texture }) {
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(positions, 3));
      if (uvs) geo.setAttribute('uv', new BufferAttribute(uvs, 2));
      geo.setIndex(new BufferAttribute(indices, 1));
      geo.computeVertexNormals();
      const mat = createRoadMaterial(color);
      if (texture && uvs) {
        mat.map = new CanvasTexture(texture as HTMLCanvasElement);
        mat.color.set(0xffffff);
      }
      const mesh = new Mesh(geo, mat);
      mesh.userData.__noCastShadow = true;
      worldGroup.add(mesh);
    },
    addLines3d(segments, { color }) {
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(segments, 3));
      worldGroup.add(new LineSegments(geo, lineMaterial(color)));
    },
    attach(object3d) {
      const root = object3d as Object3D;
      worldGroup.add(root);
      root.traverse((o) => {
        if (o.userData.daylight === 'sky') {
          const mat = (o as Mesh).material as MeshBasicMaterial;
          skyMats.set(mat, mat.color.clone());
        }
        if (o.userData.clearOnly) clearOnly.push(o);
        if (o.userData.overcast) overcasts.push(o.userData.overcast);
        if (o.userData.shownWith) lit.push({ obj: o, by: o.userData.shownWith });
      });
      applySky();
    },
    setOrigin(o) {
      // The chase camera's smoothed state lives in origin-local coordinates: move it with the frame (D6).
      chase.shift({ x: origin.x - o.x, y: origin.y - o.y, z: origin.z - o.z });
      origin = { x: o.x, y: o.y, z: o.z };
      worldGroup.position.set(-o.x, -o.y, -o.z);
    },
    addRemovableMesh(positions, indices, { color }) {
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(positions, 3));
      geo.setIndex(new BufferAttribute(indices, 1));
      geo.computeVertexNormals();
      const mat = createRoadMaterial(color);
      const mesh = new Mesh(geo, mat);
      mesh.userData.__noCastShadow = true;
      scene.add(mesh);
      return {
        remove() {
          scene.remove(mesh);
          geo.dispose();
          mat.dispose();
        },
      };
    },
    addRemovableLines3d(segments, { color }) {
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(segments, 3));
      const mat = lineMaterial(color);
      const lines = new LineSegments(geo, mat);
      scene.add(lines);
      return {
        remove() {
          scene.remove(lines);
          lineMats.delete(mat);
          geo.dispose();
          mat.dispose();
        },
      };
    },
    follow(target, dt, lampsAt) {
      const local = ({ position: p, rotation }: Pose): Pose => ({ position: { x: p.x - origin.x, y: p.y - origin.y, z: p.z - origin.z }, rotation });
      const pose = local(target.pose);
      chase.update({ ...target, pose }, dt);
      updateSunShadow(pose.position.x, pose.position.y, pose.position.z);
      aimHeadlight(lampsAt ? local(lampsAt) : pose);
      rain.update(dt, camera.position);
    },
    useCamera: (config) => chase.use(config),
    lookHeading: () => chase.heading(),
    orbit(deltaYaw, deltaPitch = 0) {
      chase.orbit(deltaYaw, deltaPitch);
    },
    zoom(delta) {
      chase.zoom(delta);
    },
    cameraZoom() {
      return chase.getZoom();
    },
    snapCamera() {
      chase.snap();
    },
    cameraPos() {
      const p = camera.position;
      return { x: p.x + origin.x, y: p.y + origin.y, z: p.z + origin.z };
    },
    project(worldPos) {
      camera.updateMatrixWorld();
      const v = new Vector3(worldPos.x - origin.x, worldPos.y - origin.y, worldPos.z - origin.z).project(camera);
      const w = canvas.clientWidth || renderer.domElement.width;
      const h = canvas.clientHeight || renderer.domElement.height;
      const x = ((v.x + 1) / 2) * w;
      const y = ((1 - v.y) / 2) * h;
      const visible = v.z >= -1 && v.z <= 1 && x >= 0 && x <= w && y >= 0 && y <= h;
      return { x, y, visible };
    },
    renderInfo() {
      return {
        softwareGl: sw,
        fullLight: useFullLight,
        composer: composer !== null,
        reversedDepth: renderer.capabilities.reversedDepthBuffer,
        logarithmicDepth: renderer.capabilities.logarithmicDepthBuffer,
        shadows: renderer.shadowMap.enabled,
        gtao: gtaoPass !== null,
        gtaoEnabled: gtaoPass?.enabled ?? false,
        msaaSamples,
      };
    },
    setGtao(on) {
      if (gtaoPass) gtaoPass.enabled = on;
    },
    render() {
      if (renderer.shadowMap.enabled) syncShadows(scene);
      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    },
    resize(width, height) {
      const pr = pixelRatio();
      renderer.setPixelRatio(pr);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (composer) {
        composer.setPixelRatio(pr);
        composer.setSize(width, height);
      }
      if (gtaoPass) {
        gtaoPass.setSize(Math.max(1, Math.round(width * pr * gtaoScale)), Math.max(1, Math.round(height * pr * gtaoScale)));
      }
    },
    dispose() {
      gtaoPass?.dispose();
      outputPass?.dispose();
      composer?.renderTarget1.depthTexture?.dispose();
      composer?.renderTarget2.depthTexture?.dispose();
      composer?.dispose();
      renderer.dispose();
    },
  };
}
