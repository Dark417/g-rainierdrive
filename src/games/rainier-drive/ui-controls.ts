// Tasks P3-3: Pure UI state + controls help overlay (#help-overlay), hide-UI toggle (U), and teleport menu wiring (T).
import type { GameDefinition, Scene } from '../../engine/core';
import type { VehicleState } from '../../engine/vehicle';
import { STATE_TELEPORT_MENU_ITEMS, TELEPORT_MENU_ITEMS, createTeleportMenu, sceneHasTeleport, teleportToTarget } from './teleport-menu';
import { createCarMenu, type CarSelection } from './car-menu';
import { canGetIn, IN_OUT_KEY } from './on-foot';
import { nearbyFerry, takeFerry, type FerryRoute } from './ferries';

export interface UiSnapshot {
  hidden: boolean;
  helpOpen: boolean;
  teleportOpen: boolean;
}

export interface UiStateController {
  snapshot(): UiSnapshot;
  toggleHelp(): UiSnapshot;
  toggleTeleport(): UiSnapshot;
  toggleHidden(): UiSnapshot;
  closePanels(): UiSnapshot;
}

/** Pure state machine for P3 overlays (F1.5 help, F6.6 hide UI, F7.1 teleport menu). */
export function createUiState(): UiStateController {
  let hidden = false;
  let helpOpen = false;
  let teleportOpen = false;
  const snapshot = (): UiSnapshot => ({ hidden, helpOpen, teleportOpen });
  return {
    snapshot,
    toggleHelp() {
      hidden = false;
      helpOpen = !helpOpen;
      if (helpOpen) teleportOpen = false;
      return snapshot();
    },
    toggleTeleport() {
      hidden = false;
      teleportOpen = !teleportOpen;
      if (teleportOpen) helpOpen = false;
      return snapshot();
    },
    toggleHidden() {
      hidden = !hidden;
      if (hidden) {
        helpOpen = false;
        teleportOpen = false;
      }
      return snapshot();
    },
    closePanels() {
      helpOpen = false;
      teleportOpen = false;
      return snapshot();
    },
  };
}

export const CONTROLS_HELP: readonly { key: string; action: string }[] = [
  { key: 'E', action: 'Get out of the car (below 5 mph)' },
  { key: 'W / S', action: 'Go / brake & reverse' },
  { key: 'A / D', action: 'Steer left / right' },
  { key: 'Space', action: 'Handbrake' },
  { key: 'Shift (hold)', action: '4× time speed (long-distance fast-forward)' },
  { key: 'Left mouse drag', action: 'Look around (recentres after 2 s)' },
  { key: 'Mouse wheel', action: 'Zoom camera in / out' },
  { key: 'R', action: 'Put car back on the road' },
  { key: 'T (1–5)', action: 'Teleport menu (1–5: Space Needle, Pike Place, Stadiums, SeaTac, Paradise; plus WA and OR towns)' },
  { key: 'F', action: 'Board nearby Puget Sound ferry' },
  { key: 'C', action: 'Car & start menu (9 cars, a motorcycle, colours, start spot)' },
  { key: 'M / = / -', action: 'Big map (click anywhere to teleport, a gold diamond for its story) / zoom minimap' },
  { key: 'N', action: 'Sound off / on' },
  { key: 'H or ?', action: 'Show or hide this Controls help' },
  { key: 'U', action: 'Hide or show all UI' },
  { key: 'F9', action: 'Save a snapshot report' },
];

/** The same list while the player is on foot (P11): its first rows are the keys that differ. */
export const FOOT_HELP: readonly { key: string; action: string }[] = [
  { key: 'E', action: 'Get into the car (within 3 m of it)' },
  { key: 'W / S', action: 'Walk to where you look / towards you' },
  { key: 'A / D', action: 'Walk left / right' },
  { key: 'Shift (hold)', action: 'Run' },
  { key: 'Left mouse drag', action: 'Look around' },
  { key: 'R', action: 'Back to the sidewalk' },
  ...CONTROLS_HELP.filter((c) => !['E', 'W / S', 'A / D', 'Space', 'Shift (hold)', 'Left mouse drag', 'R'].includes(c.key)),
];

/** The same list at a launch place and in the air (P12). */
export const FLIGHT_HELP: readonly { key: string; action: string }[] = [
  { key: 'E', action: 'Take off' },
  { key: 'A / D', action: 'Turn left / right (a turn costs a little height)' },
  { key: 'W / S', action: 'Faster, but sinking faster / slower' },
  { key: 'Shift (hold)', action: '4× time speed' },
  { key: 'Left mouse drag', action: 'Look around (recentres after 2 s)' },
  { key: 'R', action: 'Back to the launch place' },
  ...CONTROLS_HELP.filter((c) => !['E', 'W / S', 'A / D', 'Space', 'Shift (hold)', 'Left mouse drag', 'R'].includes(c.key)),
];

export interface UiControlsHandle {
  state(): UiSnapshot & { carMenuOpen: boolean };
  vehicle(): CarSelection;
  setVehicle(id: string, color?: string): void;
  ferry(id: string): { from: string; to: string };
  modalOpen(): boolean;
  ownsKey(code: string): boolean;
  /** Per rendered frame: shows `#ferry-hint` while the car is within boarding range of a ferry dock. */
  update(state: VehicleState): void;
  dispose(): void;
}

/** Frames between two dock-range checks for the ferry hint. */
const FERRY_HINT_EVERY = 10;

const PASSIVE_KEYS = new Set(['KeyH', 'KeyT', 'KeyU', 'KeyC', 'KeyF', 'Escape', 'Slash']);

/** Mounts `#help-overlay`, `#ui-hint`, and `#teleport-menu` and wires `H`/`?`, `T`, `U`, `Esc` keys. */
export function createUiControls(
  scene: Scene,
  game: GameDefinition,
  onAfterTeleport: () => void,
): UiControlsHandle {
  const ctrl = createUiState();

  const hint = document.createElement('div');
  hint.id = 'ui-hint';
  hint.textContent = 'H: Keys · T: Teleport · C: Car · U: Hide UI';
  hint.style.cssText =
    'position:fixed;right:12px;top:12px;padding:5px 9px;background:rgba(0,0,0,0.55);' +
    'color:rgba(255,255,255,0.86);font:12px monospace;border-radius:4px;z-index:5;pointer-events:none';
  document.body.appendChild(hint);

  const help = document.createElement('div');
  help.id = 'help-overlay';
  help.hidden = true;
  help.style.cssText =
    'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);min-width:340px;max-width:90vw;padding:16px 20px;' +
    'background:rgba(14,19,28,0.93);color:#f2f5f8;border:1px solid rgba(255,255,255,0.18);' +
    'border-radius:10px;font:13px/1.5 sans-serif;z-index:25;box-shadow:0 12px 32px rgba(0,0,0,0.45)';
  const rows = (list: typeof CONTROLS_HELP): string => list.map(
    (c) =>
      `<tr><td style="padding:3px 12px 3px 0;font:12px monospace;color:#80d8ff;white-space:nowrap">${c.key}</td>` +
      `<td style="padding:3px 0">${c.action}</td></tr>`,
  ).join('');
  /** The keys of what the player controls now. */
  const fillHelp = (): void => void (help.innerHTML =
    `<div style="font:600 15px sans-serif;margin-bottom:8px;color:#80d8ff">Controls (H or Esc to close)</div>` +
    `<table style="border-collapse:collapse;width:100%">${rows(scene.flight?.() ? FLIGHT_HELP : scene.active === scene.person ? FOOT_HELP : CONTROLS_HELP)}</table>`);
  fillHelp();
  document.body.appendChild(help);

  const ferryHint = document.createElement('div');
  ferryHint.id = 'ferry-hint';
  ferryHint.hidden = true;
  ferryHint.style.cssText =
    'position:fixed;left:50%;bottom:72px;transform:translateX(-50%);padding:7px 14px;background:rgba(0,0,0,0.65);' +
    'color:#fff;font:600 14px sans-serif;border-radius:6px;z-index:6;pointer-events:none';
  document.body.appendChild(ferryHint);
  const carHint = document.createElement('div');
  carHint.id = 'car-hint';
  carHint.hidden = true;
  carHint.style.cssText = ferryHint.style.cssText.replace('bottom: 72px', 'bottom: 28px');
  document.body.appendChild(carHint);
  /** Why E did nothing; shown until this time (ms). */
  let refusedUntil = 0;
  let ferryTick = 0;
  let ferryShown: FerryRoute | null = null;

  // `?menu=1` starts with the car menu open (Tasks P5-4).
  let carOpen = new URLSearchParams(location.search).get('menu') === '1';
  const syncDom = (): void => {
    const s = ctrl.snapshot();
    if (s.hidden || s.helpOpen || s.teleportOpen) carOpen = false;
    carMenu.setVisible(carOpen);
    document.body.classList.toggle('ui-hidden', s.hidden);
    if (s.helpOpen) fillHelp();
    help.hidden = !s.helpOpen;
    teleportMenu.setVisible(s.teleportOpen);
  };

  const teleportMenu = createTeleportMenu({
    items: [
      ...[...TELEPORT_MENU_ITEMS, ...STATE_TELEPORT_MENU_ITEMS].filter((it) => sceneHasTeleport(scene, it.id)),
      ...(scene.launches ?? []).map((l) => ({ id: l.id, label: `Fly: ${l.label}`, key: '', subtitle: l.subtitle })),
    ],
    onSelect(id) {
      if (scene.launches?.some((l) => l.id === id)) {
        scene.toLaunch!(id);
        onAfterTeleport();
      } else if (teleportToTarget(scene, id, game.teleports)) {
        onAfterTeleport();
      }
      ctrl.closePanels();
      syncDom();
    },
    onClose() {
      ctrl.closePanels();
      syncDom();
    },
  });

  const carMenu = createCarMenu({
    scene,
    onDrive(spot) {
      if (spot && teleportToTarget(scene, spot, game.teleports)) onAfterTeleport();
      carOpen = false;
      syncDom();
    },
    onClose() {
      carOpen = false;
      syncDom();
    },
  });

  const onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if ((tag === 'INPUT' || tag === 'TEXTAREA') && e.code !== 'Escape') return;
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'KeyC') {
      const next = !carOpen;
      if (ctrl.snapshot().hidden) ctrl.toggleHidden(); // like H and T, C brings the UI back
      ctrl.closePanels();
      carOpen = next;
      syncDom();
      return;
    }
    if (e.code === IN_OUT_KEY && scene.getInOut) {
      const why = scene.getInOut();
      carHint.textContent = why ?? '';
      refusedUntil = why ? performance.now() + 2500 : 0;
      fillHelp();
      return;
    }
    if (e.code === 'KeyF' && scene.toLocal) {
      const f = nearbyFerry(scene.active.state().pose.position, scene.toLocal);
      if (f) {
        takeFerry(scene, f.id);
        onAfterTeleport();
      }
      return;
    }
    if (e.code === 'KeyH' || e.key === '?') {
      ctrl.toggleHelp();
      syncDom();
      return;
    }
    if (e.code === 'KeyT') {
      if (teleportMenu.empty) return; // this scene has no destination
      ctrl.toggleTeleport();
      syncDom();
      return;
    }
    if (e.code === 'KeyU') {
      ctrl.toggleHidden();
      syncDom();
      return;
    }
    if (e.code === 'Escape') {
      const s = ctrl.snapshot();
      if (s.helpOpen || s.teleportOpen || carOpen) {
        carOpen = false;
        ctrl.closePanels();
        syncDom();
      }
      return;
    }
    if (ctrl.snapshot().teleportOpen) {
      teleportMenu.handleKey(e.code);
    }
  };
  window.addEventListener('keydown', onKeyDown);
  if (teleportMenu.empty) hint.textContent = 'H: Keys · C: Car · U: Hide UI';
  if (carOpen) syncDom();

  return {
    state: () => ({ ...ctrl.snapshot(), carMenuOpen: carOpen }),
    vehicle: () => carMenu.selection(),
    setVehicle: (id, color) => carMenu.select(id, color),
    ferry: (id) => takeFerry(scene, id),
    modalOpen: () => {
      const s = ctrl.snapshot();
      return s.helpOpen || s.teleportOpen || carOpen;
    },
    update(state) {
      const refused = performance.now() < refusedUntil;
      const near = !refused && canGetIn(scene);
      const ready = !refused && scene.flight?.()?.waiting === true;
      if (near) carHint.textContent = 'E: get in';
      if (ready) carHint.textContent = 'E: fly';
      carHint.hidden = !refused && !near && !ready;
      if (!scene.toLocal || ++ferryTick % FERRY_HINT_EVERY !== 1) return;
      const f = nearbyFerry(state.pose.position, scene.toLocal);
      if (f === ferryShown) return;
      ferryShown = f;
      ferryHint.hidden = !f;
      if (f) ferryHint.textContent = `F: Ferry ${f.fromLabel} → ${f.toLabel}`;
    },
    ownsKey: (code) => PASSIVE_KEYS.has(code) || (ctrl.snapshot().teleportOpen && /^Digit[1-9]$/.test(code)),
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('ui-hidden');
      hint.remove();
      ferryHint.remove();
      carHint.remove();
      help.remove();
      teleportMenu.dispose();
      carMenu.dispose();
    },
  };
}
