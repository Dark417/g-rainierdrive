// Tasks P10-F3-T1: what time it is in Seattle, where the sun stands and what light, sky and fog follow from it (cards C4 = B, C5 = A).
// Pure maths; the shell hands the result to the view. Never read by the physics.
import type { ViewEnvironment } from '../../engine/render';

export type Weather = 'clear' | 'rain' | 'fog';
/** `real` = the clock in Seattle; `game` = a day in 24 minutes, from noon; `noon` = the fixed light the game had before P10; `fixed` = that Seattle clock time today. */
export type TimeMode = { kind: 'real' } | { kind: 'game' } | { kind: 'noon' } | { kind: 'fixed'; minutes: number };

export interface EnvironmentInfo {
  /** Seattle clock, HH:MM. */
  time: string;
  weather: Weather;
  /** Degrees above the horizon (negative = set). */
  sunElevation: number;
  /** Headlights are on (night, rain, fog); street lights only at night. */
  lamps: boolean;
}

const ZONE = 'America/Los_Angeles';
const LAT = 47.6205;
const LON = -122.3493;
const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;

/** `null` and every unknown value give the default, the real Seattle time. */
export function parseTime(v: string | null | undefined): TimeMode {
  if (v === 'noon' || v === 'game') return { kind: v };
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(v ?? '');
  return m ? { kind: 'fixed', minutes: Number(m[1]) * 60 + Number(m[2]) } : { kind: 'real' };
}

export function parseWeather(v: string | null | undefined): Weather {
  return v === 'rain' || v === 'fog' ? v : 'clear';
}

const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
});

/** Seattle's wall clock at an instant, written as if it were UTC (ms). */
function wallClock(ms: number): number {
  const p: Record<string, number> = {};
  for (const { type, value } of clock.formatToParts(ms)) p[type] = Number(value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

/** The instant at which Seattle's clock shows `minutes` after midnight on the Seattle day of `now`, also across a daylight-saving change. */
export function seattleInstant(now: number, minutes: number): number {
  const wanted = Math.floor(wallClock(now) / DAY_MS) * DAY_MS + minutes * 60_000;
  let ms = wanted + 8 * 3_600_000;
  for (let i = 0; i < 2; i++) ms += wanted - wallClock(ms);
  return ms;
}

/** Sun over Seattle in degrees: elevation above the horizon (no refraction), azimuth clockwise from north. Within about 0.3 degrees. */
export function sunAt(ms: number): { elevation: number; azimuth: number } {
  const d = ms / DAY_MS + 2440587.5 - 2451545; // days since J2000
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const dec = Math.asin(Math.sin(e) * Math.sin(l));
  const gmst = 18.697374558 + 24.06570982441908 * d;
  const h = (gmst * 15 + LON) * RAD - ra; // hour angle, west positive
  const lat = LAT * RAD;
  const elevation = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h));
  const azimuth = Math.atan2(-Math.sin(h), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(h));
  return { elevation: elevation / RAD, azimuth: (azimuth / RAD + 360) % 360 };
}

type Rgb = [number, number, number];
interface Key {
  /** Sun elevation, degrees. */
  at: number;
  ambient: number;
  ambientColor: Rgb;
  sun: number;
  sunColor: Rgb;
  /** Multiplies the noon sky, water and fog colour. */
  sky: Rgb;
  /** Multiplies painted road lines and other unlit things. */
  unlit: number;
}
// All colours are linear RGB. The last row is the noon look of P0 to P9; the first is moonlight from the sun's place + 180 degrees.
const KEYS: Key[] = [
  { at: -12, ambient: 0.24, ambientColor: [0.5, 0.62, 1], sun: 0.18, sunColor: [0.6, 0.72, 1], sky: [0.012, 0.016, 0.034], unlit: 0.16 },
  { at: -5, ambient: 0.42, ambientColor: [0.6, 0.7, 1], sun: 0, sunColor: [1, 0.5, 0.3], sky: [0.16, 0.14, 0.24], unlit: 0.3 },
  { at: 0, ambient: 0.6, ambientColor: [0.95, 0.85, 0.9], sun: 0.25, sunColor: [1, 0.42, 0.18], sky: [1.7, 0.62, 0.3], unlit: 0.6 },
  { at: 6, ambient: 0.66, ambientColor: [1, 0.96, 0.94], sun: 0.9, sunColor: [1, 0.72, 0.46], sky: [1.25, 0.9, 0.75], unlit: 0.9 },
  { at: 18, ambient: 0.7, ambientColor: [1, 1, 1], sun: 1.2, sunColor: [1, 1, 1], sky: [1, 1, 1], unlit: 1 },
];
const NOON_SUN = { elevation: 59.7, azimuth: 121 };
const LAMPS_BELOW = 2; // degrees
/** Overcast: how much light is left, the sky's grey at noon (linear), and the fog distances in metres. */
const OVERCAST = {
  rain: { ambient: 1.7, sun: 0.15, grey: [0.36, 0.39, 0.43] as Rgb, near: 60, far: 1600 },
  fog: { ambient: 1.8, sun: 0.1, grey: [0.55, 0.57, 0.59] as Rgb, near: 8, far: 260 },
};

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const times = (a: Rgb, b: Rgb): Rgb => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];

/** Light, sky and fog for a sun position and a weather. */
export function lookFor(sun: { elevation: number; azimuth: number }, weather: Weather): ViewEnvironment {
  const i = KEYS.findIndex((k) => sun.elevation < k.at);
  const b = KEYS[i < 0 ? KEYS.length - 1 : i];
  const a = KEYS[i < 0 ? KEYS.length - 1 : Math.max(0, i - 1)];
  const t = b.at > a.at ? Math.max(0, (sun.elevation - a.at) / (b.at - a.at)) : 0;
  const night = sun.elevation < -5; // the directional light is the moon then; it is 0 at the switch, so nothing jumps
  const elevation = Math.max(night ? 35 : 3, sun.elevation) * RAD;
  const azimuth = (sun.azimuth + (night ? 180 : 0)) * RAD;
  const w = weather === 'clear' ? null : OVERCAST[weather];
  const sky = mix(a.sky, b.sky, t);
  return {
    ambient: { color: mix(a.ambientColor, b.ambientColor, t), intensity: lerp(a.ambient, b.ambient, t) * (w?.ambient ?? 1) },
    sun: {
      color: mix(a.sunColor, b.sunColor, t),
      intensity: lerp(a.sun, b.sun, t) * (w?.sun ?? 1),
      direction: { x: Math.sin(azimuth) * Math.cos(elevation), y: Math.sin(elevation), z: -Math.cos(azimuth) * Math.cos(elevation) },
    },
    sky,
    unlit: lerp(a.unlit, b.unlit, t),
    overcast: w ? { color: times(w.grey, sky), near: w.near, far: w.far } : null,
    lamps: sun.elevation < LAMPS_BELOW || w !== null,
    streetLights: sun.elevation < LAMPS_BELOW,
    rain: weather === 'rain',
  };
}

export interface GameEnvironment {
  /** The picture for now; changes slowly, so a few calls a second are enough. */
  look(): ViewEnvironment;
  info(): EnvironmentInfo;
}

/** `now` is for tests. */
export function createEnvironment(opts: { time: TimeMode; weather: Weather }, now: () => number = Date.now): GameEnvironment {
  const { time, weather } = opts;
  const started = now();
  const instant = (): number => {
    if (time.kind === 'fixed') return seattleInstant(started, time.minutes);
    if (time.kind === 'noon') return seattleInstant(started, 720);
    if (time.kind === 'game') return seattleInstant(started, 720) + (now() - started) * 60;
    return now();
  };
  /** Seattle's clock; a game day has its own, which no daylight-saving change moves. */
  const shown = (): number => (time.kind === 'game' ? (720 * 60_000 + (now() - started) * 60) % DAY_MS : wallClock(instant()));
  const sun = (): { elevation: number; azimuth: number } => (time.kind === 'noon' ? NOON_SUN : sunAt(instant()));
  return {
    look: () => lookFor(sun(), weather),
    info() {
      const s = sun();
      return {
        time: new Date(shown()).toISOString().slice(11, 16),
        weather,
        sunElevation: s.elevation,
        lamps: lookFor(s, weather).lamps,
      };
    },
  };
}
