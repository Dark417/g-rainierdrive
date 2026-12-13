// Tasks P3-2: Teleport menu data, pure teleport helper, and DOM overlay (#teleport-menu) for F7.1 / F7.2.
import type { LatLon, Scene } from '../../engine/core';
import type { TeleportId } from './roads';

export interface TeleportMenuItem {
  id: TeleportId;
  label: string;
  key: string;
  subtitle: string;
}

/** Teleport spots shown in the `T` menu and `#car-menu` (Requirements F7.2, F7.3). */
export const TELEPORT_MENU_ITEMS: readonly TeleportMenuItem[] = [
  { id: 'spaceNeedle', label: 'Space Needle', key: '1', subtitle: 'Seattle Center' },
  { id: 'pikePlace', label: 'Pike Place', key: '2', subtitle: 'Pike Place Market & Waterfront' },
  { id: 'stadiums', label: 'Stadiums', key: '3', subtitle: 'Lumen Field & T-Mobile Park' },
  { id: 'seatac', label: 'SeaTac', key: '4', subtitle: 'SeaTac Airport Arrivals' },
  { id: 'paradise', label: 'Paradise', key: '5', subtitle: 'Mt. Rainier (5,400 ft)' },
];

/** True when `scene` can place the car at teleport `id`: road scenes list their destinations in `safePoses`. */
export function sceneHasTeleport(scene: Scene, id: string): boolean {
  if (!scene.roads || !scene.safePoses) return true;
  return id in scene.safePoses;
}

/** Teleports the active vehicle onto a valid road pose for `id` (prefers scene.safePoses, else nearestValidPose). */
export function teleportToTarget(scene: Scene, id: string, teleports: Record<string, LatLon>): boolean {
  if (!sceneHasTeleport(scene, id)) return false;
  const safe = scene.safePoses?.[id];
  if (safe) {
    scene.active.spawn(safe, 0);
    scene.refresh?.();
    return true;
  }
  const ll = teleports[id];
  if (!ll || !scene.toLocal || !scene.constraint) return false;
  const pose = scene.constraint.nearestValidPose(scene.toLocal(ll), { planar: true });
  scene.active.spawn(pose, 0);
  scene.refresh?.();
  return true;
}

export interface TeleportMenuHandle {
  setVisible(open: boolean): void;
  /** Handles shortcut keys 1-4 while open; returns true when consumed. */
  handleKey(code: string): boolean;
  dispose(): void;
}

/** Creates the `#teleport-menu` overlay (hidden until toggled via `T`). */
export function createTeleportMenu(opts: {
  items?: readonly TeleportMenuItem[];
  onSelect(id: TeleportId): void;
  onClose(): void;
}): TeleportMenuHandle {
  const items = opts.items ?? TELEPORT_MENU_ITEMS;
  const root = document.createElement('div');
  root.id = 'teleport-menu';
  root.hidden = true;
  root.style.cssText =
    'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);min-width:290px;padding:16px 18px;' +
    'background:rgba(14,19,28,0.92);color:#f2f5f8;border:1px solid rgba(255,255,255,0.18);' +
    'border-radius:10px;font:14px/1.4 sans-serif;z-index:25;box-shadow:0 12px 32px rgba(0,0,0,0.45)';

  const title = document.createElement('div');
  title.textContent = 'Teleport (T or Esc to close)';
  title.style.cssText = 'font:600 15px sans-serif;margin-bottom:10px;color:#80d8ff';
  root.appendChild(title);

  const list = document.createElement('div');
  list.style.cssText = 'display:flex;flex-direction:column;gap:8px';

  for (const item of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.teleport = item.id;
    btn.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:9px 12px;' +
      'background:rgba(255,255,255,0.08);color:#fff;border:1px solid rgba(255,255,255,0.14);border-radius:6px;' +
      'cursor:pointer;text-align:left;font:inherit';
    btn.innerHTML =
      `<span><strong>${item.label}</strong><span style="display:block;font-size:12px;opacity:0.72">${item.subtitle}</span></span>` +
      `<kbd style="padding:2px 7px;background:rgba(255,255,255,0.14);border-radius:4px;font:12px monospace">${item.key}</kbd>`;
    btn.addEventListener('click', () => opts.onSelect(item.id));
    list.appendChild(btn);
  }
  root.appendChild(list);
  document.body.appendChild(root);

  return {
    setVisible(open) {
      root.hidden = !open;
    },
    handleKey(code) {
      if (root.hidden) return false;
      if (code === 'Escape') {
        opts.onClose();
        return true;
      }
      const match = /^Digit([1-9])$/.exec(code);
      if (match) {
        const item = items.find((it) => it.key === match[1]);
        if (item) {
          opts.onSelect(item.id);
          return true;
        }
      }
      return false;
    },
    dispose() {
      root.remove();
    },
  };
}
