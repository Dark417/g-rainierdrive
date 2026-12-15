// Task P10-F6-T2: the soft strip beside streets is a sidewalk. Which edges have one, and how the car slows on it.
import type { ControlInput } from '../../engine/core';
import { isHardEdge, type RoadEdge, type SoftStrip } from '../../engine/world';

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

/** The driver's input on the sidewalk: less throttle near the limit, brakes above it. Slower than that nothing changes. */
export function onSidewalk(input: ControlInput, speed: number, topSpeed: number): ControlInput {
  const over = speed - SIDEWALK_SPEED * topSpeed;
  if (over <= -1) return input;
  if (over <= 0) return { ...input, throttle: input.throttle * -over };
  return { ...input, throttle: 0, brake: Math.max(input.brake, BRAKE * Math.min(1, over)) };
}
