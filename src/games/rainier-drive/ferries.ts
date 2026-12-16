// Tasks P7-3: Puget Sound ferry crossings (Roadmap P7: dock-to-dock teleport across water).
import { intoCar, type LatLon, type Scene } from '../../engine/core';
import type { Vec3 } from '../../engine/sim';

export interface FerryRoute {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly fromLabel: string;
  readonly toLabel: string;
  readonly fromPos: LatLon;
  readonly toPos: LatLon;
}

export const FERRY_ROUTES: readonly FerryRoute[] = [
  {
    id: 'seattle-bainbridge',
    from: 'seattleDock',
    to: 'bainbridge',
    fromLabel: 'Seattle Colman Dock',
    toLabel: 'Bainbridge Island',
    fromPos: { lat: 47.6026, lon: -122.3387 },
    toPos: { lat: 47.6236, lon: -122.5105 },
  },
  {
    id: 'bainbridge-seattle',
    from: 'bainbridge',
    to: 'seattleDock',
    fromLabel: 'Bainbridge Island',
    toLabel: 'Seattle Colman Dock',
    fromPos: { lat: 47.6236, lon: -122.5105 },
    toPos: { lat: 47.6026, lon: -122.3387 },
  },
  {
    id: 'edmonds-kingston',
    from: 'edmonds',
    to: 'kingston',
    fromLabel: 'Edmonds',
    toLabel: 'Kingston',
    fromPos: { lat: 47.8133, lon: -122.3852 },
    toPos: { lat: 47.7966, lon: -122.4966 },
  },
  {
    id: 'kingston-edmonds',
    from: 'kingston',
    to: 'edmonds',
    fromLabel: 'Kingston',
    toLabel: 'Edmonds',
    fromPos: { lat: 47.7966, lon: -122.4966 },
    toPos: { lat: 47.8133, lon: -122.3852 },
  },
  {
    id: 'mukilteo-clinton',
    from: 'mukilteo',
    to: 'clinton',
    fromLabel: 'Mukilteo',
    toLabel: 'Clinton (Whidbey Island)',
    fromPos: { lat: 47.9497, lon: -122.3046 },
    toPos: { lat: 47.9746, lon: -122.3517 },
  },
  {
    id: 'clinton-mukilteo',
    from: 'clinton',
    to: 'mukilteo',
    fromLabel: 'Clinton (Whidbey Island)',
    toLabel: 'Mukilteo',
    fromPos: { lat: 47.9746, lon: -122.3517 },
    toPos: { lat: 47.9497, lon: -122.3046 },
  },
];

export function findFerry(id: string): FerryRoute | undefined {
  return FERRY_ROUTES.find((r) => r.id === id);
}

/** Returns the closest ferry route whose boarding dock is within `radiusM` of `worldPos`, or null. */
export function nearbyFerry(worldPos: Vec3, toLocal: (ll: LatLon) => Vec3, radiusM = 350): FerryRoute | null {
  let best: FerryRoute | null = null;
  let bestD = radiusM;
  for (const r of FERRY_ROUTES) {
    const p = toLocal(r.fromPos);
    const d = Math.hypot(worldPos.x - p.x, worldPos.z - p.z);
    if (d <= bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

/** Teleports the active vehicle across Puget Sound onto the destination ferry dock's nearest valid road pose. */
export function takeFerry(scene: Scene, id: string): { from: string; to: string } {
  const route = findFerry(id);
  if (!route) throw new Error(`__rd.ferry: unknown ferry "${id}"; available: ${FERRY_ROUTES.map((r) => r.id).join(', ')}`);
  if (!scene.toLocal || !scene.constraint) throw new Error('__rd.ferry: scene has no map');
  const pose = scene.constraint.nearestValidPose(scene.toLocal(route.toPos), { planar: true });
  intoCar(scene);
  scene.active.spawn(pose, 0);
  scene.refresh?.();
  return { from: route.from, to: route.to };
}
