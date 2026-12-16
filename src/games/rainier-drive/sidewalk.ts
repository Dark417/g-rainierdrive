// Task P10-F6-T2: the soft strip beside streets is a sidewalk. Which edges have one, and how the car slows on it.
import type { ControlInput } from '../../engine/core';
import type { Enu } from '../../engine/geo';
import type { BarrierRule } from '../../engine/scenery';
import { createStreetMetres, isHardEdge, type RoadEdge, type RoadGraph, type SoftStrip } from '../../engine/world';
import { COUNTRY_M, openTown } from './town';

/** Metres of sidewalk beside every soft road edge. Not 3: the P2 crossing test probes points 3 m beside a road, which would lie exactly on the wall. */
export const SIDEWALK_M = 2.8;
/**
 * The curb: the sidewalk lies this far (m) above the street, a step the car climbs; level with it at crossings (user,
 * 2026-12-15). Not 0.12: that is the height of the car's floor, which then struck the curb first. Of 1,500 hits on the
 * walls behind it at 25 m/s, 50 flipped with 0.12, 18 with 0.1, 7 with 0.08 and 6 without a curb.
 */
export const CURB_M = 0.08;
export const SIDEWALK_COLOR = 0x8f8c84;
/** Medians (P10-F6-T3): drawn this far (m) above their level surface, so the planted part stands a little over the bare curb around it. */
export const MEDIAN_LIFT = 0.07;
export const GRASS_COLOR = 0x5c7a45;
export const BRICK_COLOR = 0x8c5a48;
/** It is drawn this far (m) under its collider. */
export const SIDEWALK_DROP = 0.06;
/** Card C11 = A: top speed on the sidewalk, as a part of the car's. */
export const SIDEWALK_SPEED = 0.7;
/** The map has no water; a road this low (m above the sea) is a dock or runs along the shore and keeps its wall (card C12). */
const SHORE_Y = 2;
const BRAKE = 0.7;

export const SIDEWALK: SoftStrip = {
  width: SIDEWALK_M,
  curb: CURB_M,
  medians: true,
  hard: (e: RoadEdge) => isHardEdge(e) || e.points.some((p) => p.y < SHORE_Y),
};

/** Beside a country road the strip is a paved shoulder (P10-F10-T2): no curb, the colour of worn asphalt. */
export const SHOULDER_COLOR = 0x67665f;

/** Whether (x, z) is in the country: few streets around, and not near the centre of a town. */
export function createCountry(graph: RoadGraph, enu: Enu): (x: number, z: number) => boolean {
  const streets = createStreetMetres(graph);
  return (x, z) => streets(x, z) < COUNTRY_M && openTown(enu.toLatLon({ x, y: 0, z })) > 0.5;
}

/** The sidewalk of `graph`'s streets: with a curb in towns, level shoulders in the country. An edge is judged by its middle point. */
export function sidewalkOf(graph: RoadGraph, enu: Enu): SoftStrip {
  const country = createCountry(graph, enu);
  return {
    ...SIDEWALK,
    curbed: (e) => {
      const p = e.points[Math.floor(e.points.length / 2)];
      return !country(p.x, p.z);
    },
  };
}

/** Roads this high (m) have guard rails on the outside of their bends: below it the land beside them is mostly flat. */
const HILLS_Y = 150;

/**
 * Guard rails (P10-F10-T2), by rule until OSM's own come with the next road data: motorways and ramps have steel on the
 * right and concrete towards the other carriageway, bridges concrete on both sides, country roads in the hills steel on
 * the outside of bends. They stand where the corridor's wall is.
 */
export const barrierRule: BarrierRule = (e, side) => {
  if (e.tunnel || e.covered) return null;
  if (e.bridge || e.layer > 0) return { kind: 'concrete', offset: 0.35, bendsOnly: false };
  if (/^motorway/.test(e.highway) || e.highway === 'trunk_link') {
    return { kind: e.oneway && side === -1 && e.highway === 'motorway' ? 'concrete' : 'steel', offset: 0.35, bendsOnly: false };
  }
  if (e.points[0].y < HILLS_Y || /^(residential|living_street|service)$/.test(e.highway)) return null;
  return { kind: 'steel', offset: SIDEWALK_M + 0.35, bendsOnly: true };
};

/** The driver's input on the sidewalk: less throttle near the limit, brakes above it. Slower than that nothing changes. */
export function onSidewalk(input: ControlInput, speed: number, topSpeed: number): ControlInput {
  const over = speed - SIDEWALK_SPEED * topSpeed;
  if (over <= -1) return input;
  if (over <= 0) return { ...input, throttle: input.throttle * -over };
  return { ...input, throttle: 0, brake: Math.max(input.brake, BRAKE * Math.min(1, over)) };
}
