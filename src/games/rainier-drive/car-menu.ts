// Tasks P5-4: Car & start menu (#car-menu, key C): pick one of the 9 cars or the motorcycle, paint colour, start spot, then Drive (F1.4, F9.1, F9.2).
import type { Scene } from '../../engine/core';
import { PLAYER_VEHICLES, findCar, hexToColorInt, resolveCarSelection } from './cars';
import { TELEPORT_MENU_ITEMS, sceneHasTeleport } from './teleport-menu';

export interface CarSelection {
  id: string;
  brand: string;
  model: string;
  body: string;
  color: string;
}

const STORE_ID = 'rd.car';
const STORE_COLOR = 'rd.carColor';

function readStore(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function writeStore(k: string, v: string): void {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode: selection just is not remembered */
  }
}

export interface CarMenuHandle {
  setVisible(open: boolean): void;
  selection(): CarSelection;
  /** Selects a car (and optionally a hex colour from its palette or any #rrggbb), draws it, remembers it. */
  select(id: string, color?: string): void;
  dispose(): void;
}

export function createCarMenu(opts: {
  scene: Scene;
  /** Called by Drive with the chosen start spot id (or null = stay), after the menu asked to close. */
  onDrive(spot: string | null): void;
  onClose(): void;
}): CarMenuHandle {
  const { scene } = opts;
  const init = resolveCarSelection(readStore(STORE_ID), readStore(STORE_COLOR));
  let carId = init.car.id;
  let color = init.color;
  let spot: string | null = null;

  const root = document.createElement('div');
  root.id = 'car-menu';
  root.hidden = true;
  root.style.cssText =
    'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:min(420px,92vw);box-sizing:border-box;' +
    'max-height:92vh;overflow-y:auto;padding:16px 18px;' +
    'background:rgba(14,19,28,0.94);color:#f2f5f8;border:1px solid rgba(255,255,255,0.18);' +
    'border-radius:10px;font:14px/1.4 sans-serif;z-index:25;box-shadow:0 12px 32px rgba(0,0,0,0.45)';
  const BTN =
    'padding:7px 10px;background:rgba(255,255,255,0.08);color:#fff;border:1px solid rgba(255,255,255,0.14);border-radius:6px;cursor:pointer;font:inherit;text-align:left';
  const head = (t: string): string => `<div style="font:600 13px sans-serif;margin:10px 0 6px;color:#80d8ff">${t}</div>`;

  const carBox = document.createElement('div');
  carBox.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px';
  const swatchBox = document.createElement('div');
  swatchBox.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
  const spotBox = document.createElement('div');
  spotBox.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
  const drive = document.createElement('button');
  drive.type = 'button';
  drive.dataset.carDrive = '1';
  drive.textContent = 'Drive';
  drive.style.cssText = BTN + ';margin-top:14px;width:100%;text-align:center;font-weight:600;background:#1f6f43';

  root.innerHTML = '<div style="font:600 15px sans-serif;color:#80d8ff">Car &amp; start (C or Esc to close)</div>';
  root.insertAdjacentHTML('beforeend', head('Car'));
  root.appendChild(carBox);
  root.insertAdjacentHTML('beforeend', head('Colour'));
  root.appendChild(swatchBox);
  // a scene without destinations (physics) shows no start spot at all
  if (TELEPORT_MENU_ITEMS.some((it) => sceneHasTeleport(scene, it.id))) {
    root.insertAdjacentHTML('beforeend', head('Start spot (optional)'));
    root.appendChild(spotBox);
  }
  root.appendChild(drive);
  document.body.appendChild(root);

  /** The scene says what is driven: a replay (F9) may have put the player in another vehicle. */
  const readScene = (): void => {
    const now = scene.vehicleAppearance?.();
    if (!now || !findCar(now.id)) return;
    carId = now.id;
    if (now.color !== hexToColorInt(color)) color = `#${now.color.toString(16).padStart(6, '0')}`;
  };
  const apply = (): void => {
    const car = findCar(carId)!;
    scene.setVehicleAppearance?.({ id: car.id, body: car.body as 'sedan' | 'suv' | 'wagon' | 'pickup' | 'motorcycle', visualSize: car.visualSize, color: hexToColorInt(color) });
    writeStore(STORE_ID, car.id);
    writeStore(STORE_COLOR, color);
  };

  const mark = (el: HTMLElement, on: boolean): void => {
    el.style.outline = on ? '2px solid #80d8ff' : 'none';
  };

  const renderSwatches = (): void => {
    swatchBox.replaceChildren();
    for (const hex of findCar(carId)!.colors) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.carColor = hex;
      b.title = hex;
      b.style.cssText = `width:30px;height:30px;border-radius:50%;border:1px solid #fff8;cursor:pointer;background:${hex}`;
      mark(b, hex.toLowerCase() === color.toLowerCase());
      b.addEventListener('click', () => {
        readScene();
        color = hex;
        apply();
        refresh();
      });
      swatchBox.appendChild(b);
    }
  };

  const refresh = (): void => {
    for (const b of carBox.children) mark(b as HTMLElement, (b as HTMLElement).dataset.carId === carId);
    for (const b of spotBox.children) mark(b as HTMLElement, (b as HTMLElement).dataset.startSpot === spot);
    renderSwatches();
  };

  for (const c of PLAYER_VEHICLES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.carId = c.id;
    b.style.cssText = BTN;
    b.innerHTML = `<strong>${c.brand} ${c.model}</strong><span style="display:block;font-size:12px;opacity:0.72">${c.body}</span>`;
    b.addEventListener('click', () => {
      carId = c.id;
      if (!c.colors.some((x) => x.toLowerCase() === color.toLowerCase())) color = c.colors[0];
      apply();
      refresh();
    });
    carBox.appendChild(b);
  }
  for (const it of TELEPORT_MENU_ITEMS) {
    if (!sceneHasTeleport(scene, it.id)) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.startSpot = it.id;
    b.style.cssText = BTN;
    b.textContent = it.label;
    b.addEventListener('click', () => {
      spot = spot === it.id ? null : it.id;
      refresh();
    });
    spotBox.appendChild(b);
  }
  drive.addEventListener('click', () => {
    const s = spot;
    spot = null;
    refresh();
    opts.onDrive(s);
  });
  refresh();
  apply();

  const selection = (): CarSelection => {
    readScene();
    const c = findCar(carId)!;
    return { id: c.id, brand: c.brand, model: c.model, body: c.body, color };
  };

  return {
    setVisible(open) {
      if (open) {
        readScene();
        refresh();
      }
      root.hidden = !open;
    },
    selection,
    select(id, hex) {
      const c = findCar(id);
      if (!c) throw new Error(`__rd.setVehicle: unknown car "${id}"; available: ${PLAYER_VEHICLES.map((x) => x.id).join(', ')}`);
      if (hex !== undefined && !/^#[0-9a-fA-F]{6}$/.test(hex)) throw new Error('__rd.setVehicle: color must be #rrggbb');
      carId = c.id;
      color = hex ?? c.colors[0];
      apply();
      refresh();
    },
    dispose() {
      root.remove();
    },
  };
}
