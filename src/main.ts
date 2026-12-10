// Browser shell: reads the URL parameters, wires physics + view + input + loop around the game's scene.
import { createKeyboardInput, createLoop } from './engine/core';
import { createView } from './engine/render';
import { createPhysicsWorld } from './engine/sim';
import { game } from './games/rainier-drive';

const params = new URLSearchParams(location.search);
export const options = {
  scene: params.get('scene') ?? game.defaultScene,
  tiles: params.get('tiles'),
  fps: params.get('fps'),
};

const DEFAULT_FPS = 30;

/** `?fps=` wins (and is remembered), then localStorage, then 30. 0 = uncapped. */
function resolveFpsCap(): number {
  const parse = (v: string | null) => (v !== null && v.trim() !== '' && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : null);
  const fromUrl = parse(options.fps);
  try {
    if (fromUrl !== null) {
      localStorage.setItem('rd.fps', String(fromUrl));
      return fromUrl;
    }
    return parse(localStorage.getItem('rd.fps')) ?? DEFAULT_FPS;
  } catch {
    return fromUrl ?? DEFAULT_FPS;
  }
}

async function start(): Promise<void> {
  const makeScene = game.scenes[options.scene];
  if (!makeScene) {
    const el = document.getElementById('error');
    if (el) el.textContent = `Unknown scene: ${options.scene}`;
    return;
  }
  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  const view = createView(canvas);
  const fit = () => view.resize(window.innerWidth, window.innerHeight);
  fit();
  window.addEventListener('resize', fit);

  const physics = await createPhysicsWorld();
  const scene = await makeScene({ physics, view });
  const input = createKeyboardInput(window, game.bindings);
  const fpsCap = resolveFpsCap();
  let frames = 0;

  const loop = createLoop({
    stepper: scene,
    readInput: () => input.read(),
    fpsCap: () => fpsCap,
    render: () => {
      const s = scene.active.state();
      view.follow(s.pose);
      view.render();
      // Readable state for tests until window.__rd (P0-10) replaces it.
      frames++;
      canvas.dataset.frames = String(frames);
      canvas.dataset.speed = s.speed.toFixed(3);
      canvas.dataset.z = s.pose.position.z.toFixed(3);
    },
  });
  loop.start();
}

void start();
