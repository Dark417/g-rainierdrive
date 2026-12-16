// Tasks P10-F4-T1: what the car sounds like at a speed and throttle. Pure numbers; `graph.ts` plays them.

export interface AudioInput {
  /** Forward speed, m/s; reverse counts as its size. */
  speed: number;
  /** The car's top speed, m/s. */
  topSpeed: number;
  /** 0..1: how hard the engine works. */
  throttle: number;
  /** 0..1: how busy the surroundings are. */
  city: number;
  /** false = nobody drives: no engine and no wind (P11). Default true. */
  engine?: boolean;
}

/** Gains are 0..1 before the master volume; frequencies in Hz. */
export interface AudioMix {
  engineHz: number;
  engineGain: number;
  /** Low-pass on the engine: an engine under load sounds brighter. */
  engineCutoffHz: number;
  windGain: number;
  windHz: number;
  cityGain: number;
}

const clamp01 = (v: number): number => (v > 0 ? Math.min(1, v) : 0); // NaN -> 0

/** Every value rises (or stays) with speed and throttle, so nothing warbles while the car accelerates. */
export function mixFor(i: AudioInput): AudioMix {
  const v = clamp01(Math.abs(i.speed) / i.topSpeed);
  const t = clamp01(i.throttle);
  const on = i.engine === false ? 0 : 1;
  return {
    engineHz: 48 + 112 * v + 14 * t,
    engineGain: on * (0.28 + 0.22 * v + 0.3 * t),
    engineCutoffHz: 260 + 500 * v + 640 * t,
    windGain: on * 0.75 * v * v,
    windHz: 350 + 850 * v,
    cityGain: 0.3 * clamp01(i.city),
  };
}
