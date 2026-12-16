// P12-F2: a pilot that stays in the lift along a ridge. Twice a second it flies a few turns ahead in its head and takes
// the one that ends highest, as long as it keeps clear of the slope.
import { glide, type Air, type GlideState, type ParagliderSpec } from '../vehicle';
import type { Bot } from './bots';

const EVERY = 30; // ticks between decisions
const LOOK_S = 40; // how far ahead it looks
const DT = 0.5; // s, step of the flight in its head
const CLEAR = 30; // m over the ground it wants to keep; every metre less costs it 10 m of height
const TURNS = [0, -0.4, 0.4, -1, 1]; // straight ahead first: it wins a tie
const TURN_S = [4, 8, 16];

export function soarBot(air: Air, spec: ParagliderSpec): Bot {
  let steer = 0;
  const score = (from: GlideState, turn: number, seconds: number): number => {
    let s = from, closest = CLEAR;
    for (let t = 0; t < LOOK_S; t += DT) {
      s = glide(s, { throttle: 0, brake: 0, steer: t < seconds ? turn : 0, handbrake: 0 }, spec, air, DT);
      if (s.landed) return -1e6 + t;
      const ground = air.groundAt(s.position.x, s.position.z);
      if (ground !== null) closest = Math.min(closest, s.position.y - ground);
    }
    return s.position.y - (CLEAR - closest) * 10;
  };
  return (s, tick) => {
    if (tick % EVERY === 0) {
      const now: GlideState = { position: s.pose.position, heading: s.heading, bank: s.lean ?? 0, speed: s.speed, climb: s.velocity.y, landed: s.onGround };
      let best = -Infinity;
      for (const turn of TURNS) {
        for (const seconds of turn === 0 ? [0] : TURN_S) {
          const v = score(now, turn, seconds);
          if (v > best) { best = v; steer = turn; }
        }
      }
    }
    return { throttle: 0, brake: 0, steer, handbrake: 0 };
  };
}
