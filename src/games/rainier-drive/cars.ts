// Tasks P5-1: Car catalog loader & lookup helpers (Design Doc 6, F9.1, F9.2).
// Pure data only (no three.js); every car shares `carPhysics` (F9.3), a motorcycle has `motorcyclePhysics` (P10-F11).
import type { VehicleCatalogEntry } from '../../engine/core';
import type { TrafficModel } from '../../engine/traffic';
import carsJson from '../../../data/cars.json';
import motorcyclesJson from '../../../data/motorcycles.json';

const entry = (c: (typeof carsJson.cars)[number]): VehicleCatalogEntry => ({
  id: c.id,
  brand: c.brand,
  model: c.model,
  body: c.body,
  visualSize: [c.visualSize[0], c.visualSize[1], c.visualSize[2]],
  model3d: c.model3d,
  colors: [...c.colors],
});
export const CAR_CATALOG: readonly VehicleCatalogEntry[] = carsJson.cars.map(entry);
export const MOTORCYCLES: readonly VehicleCatalogEntry[] = motorcyclesJson.motorcycles.map(entry);
/** Everything the player can pick. */
export const PLAYER_VEHICLES: readonly VehicleCatalogEntry[] = [...CAR_CATALOG, ...MOTORCYCLES];

/** About this share of the NPC traffic rides a motorcycle (P10-F11-T2); the cars share the rest evenly. */
const MOTORCYCLE_SHARE = 0.05;
export const TRAFFIC_MODELS: TrafficModel[] = PLAYER_VEHICLES.map((c) => ({
  id: c.id, body: c.body as TrafficModel['body'], visualSize: c.visualSize, colors: c.colors,
  weight: c.body === 'motorcycle' ? MOTORCYCLE_SHARE / MOTORCYCLES.length : (1 - MOTORCYCLE_SHARE) / CAR_CATALOG.length,
}));

export const DEFAULT_CAR_ID = CAR_CATALOG[0]?.id ?? 'toyota-camry';

export function findCar(id: string | null | undefined): VehicleCatalogEntry | undefined {
  if (!id) return undefined;
  return PLAYER_VEHICLES.find((c) => c.id === id);
}

/** Resolves a car id and optional hex paint color, falling back cleanly to the default car and its first color. */
export function resolveCarSelection(
  id?: string | null,
  color?: string | null,
): { car: VehicleCatalogEntry; color: string } {
  const car = findCar(id) ?? CAR_CATALOG[0];
  const validHex = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : null;
  return { car, color: validHex ?? car.colors[0] ?? '#1f3a93' };
}

/** Converts `#rrggbb` to a 24-bit integer color for 3D materials. */
export function hexToColorInt(hex: string): number {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  return m ? parseInt(m[1], 16) : 0x1f3a93;
}
