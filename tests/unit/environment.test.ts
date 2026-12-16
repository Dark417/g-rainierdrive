// P10-F3-T1: Seattle time (with daylight saving), sun position, light, and the ?time= / ?weather= values.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createEnvironment, lookFor, parseTime, parseWeather, seattleInstant, sunAt } from '../../src/games/rainier-drive';

const at = (iso: string): number => Date.parse(iso);
const lum = (c: [number, number, number]): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

describe('Seattle time', () => {
  it('finds the instant of a clock time in winter, in summer and on both change days', () => {
    const cases: [string, number, string][] = [
      ['2026-12-15T20:00:00Z', 22 * 60, '2026-12-16T06:00:00.000Z'], // PST = UTC-8
      ['2026-07-01T20:00:00Z', 22 * 60, '2026-07-02T05:00:00.000Z'], // PDT = UTC-7
      ['2026-12-16T05:00:00Z', 60, '2026-12-15T09:00:00.000Z'], // 21:00 on the 15th in Seattle, already the 16th in UTC
      ['2026-03-08T20:00:00Z', 60, '2026-03-08T09:00:00.000Z'], // clocks go forward at 02:00: before
      ['2026-03-08T20:00:00Z', 12 * 60, '2026-03-08T19:00:00.000Z'], // and after
      ['2026-11-01T20:00:00Z', 30, '2026-11-01T07:30:00.000Z'], // clocks go back at 02:00: before
      ['2026-11-01T20:00:00Z', 12 * 60, '2026-11-01T20:00:00.000Z'],
    ];
    for (const [now, minutes, want] of cases) expect(new Date(seattleInstant(at(now), minutes)).toISOString(), `${now} ${minutes}`).toBe(want);
  });

  it('the same clock time is an hour of sun apart across the change day', () => {
    const before = sunAt(seattleInstant(at('2026-03-07T20:00:00Z'), 8 * 60)).elevation;
    const after = sunAt(seattleInstant(at('2026-03-08T20:00:00Z'), 8 * 60)).elevation;
    expect(before - after).toBeGreaterThan(8);
  });
});

describe('sun over Seattle', () => {
  it('stands where 90 - latitude + declination puts it at solar noon, due south', () => {
    for (const [iso, elevation] of [['2026-06-21T20:11:00Z', 65.8], ['2026-12-21T20:08:00Z', 18.9], ['2026-03-20T20:17:00Z', 42.4]] as const) {
      const s = sunAt(at(iso));
      expect(Math.abs(s.elevation - elevation), iso).toBeLessThan(0.5);
      expect(Math.abs(s.azimuth - 180), iso).toBeLessThan(1.5);
    }
  });
  it('rises in the east, sets in the west, and is at the horizon at the published sunset of 2026-12-15 (16:18 PST)', () => {
    const set = sunAt(at('2026-12-16T00:18:00Z'));
    expect(Math.abs(set.elevation + 0.83)).toBeLessThan(0.5); // sunset = upper edge, with refraction
    expect(set.azimuth).toBeGreaterThan(220);
    expect(sunAt(at('2026-06-21T13:00:00Z')).azimuth).toBeLessThan(90);
    expect(sunAt(at('2026-12-16T08:00:00Z')).elevation).toBeLessThan(-50);
  });
});

describe('light', () => {
  const sun = (elevation: number) => ({ elevation, azimuth: 180 });
  it('high sun is the look of before P10: white light 1.2, ambient 0.7, untouched sky', () => {
    for (const e of [18, 40, 65]) {
      const l = lookFor(sun(e), 'clear');
      expect(l.ambient).toEqual({ color: [1, 1, 1], intensity: 0.7 });
      expect(l.sun).toMatchObject({ color: [1, 1, 1], intensity: 1.2 });
      expect([l.sky, l.unlit, l.overcast]).toEqual([[1, 1, 1], 1, null]);
    }
  });
  it('sunset is orange, night is dark and blue but not black', () => {
    const dusk = lookFor(sun(0), 'clear');
    expect(dusk.sun.color[0]).toBeGreaterThan(2 * dusk.sun.color[2]);
    const night = lookFor(sun(-40), 'clear');
    expect(lum(night.sky)).toBeLessThan(0.03);
    expect(night.sky[2]).toBeGreaterThan(night.sky[0]);
    expect(night.ambient.intensity + night.sun.intensity).toBeGreaterThan(0.1);
    expect(night.sun.direction.y).toBeGreaterThan(0.3); // the moon lights from above
  });
  it('changes without a jump as the sun moves, and the light direction is a unit vector from above', () => {
    for (const weather of ['clear', 'rain', 'fog'] as const) {
      for (let e = -60; e < 66; e += 0.1) {
        const [a, b] = [lookFor(sun(e), weather), lookFor(sun(e + 0.1), weather)];
        expect(Math.abs(lum(a.sky) - lum(b.sky)), `sky at ${e}`).toBeLessThan(0.02);
        expect(Math.abs(a.ambient.intensity - b.ambient.intensity)).toBeLessThan(0.02);
        expect(Math.abs(a.sun.intensity - b.sun.intensity)).toBeLessThan(0.02);
        const d = a.sun.direction;
        expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1);
        expect(d.y).toBeGreaterThan(0);
        // the moon takes over from the sun only while neither shines
        if (Math.hypot(d.x - b.sun.direction.x, d.y - b.sun.direction.y, d.z - b.sun.direction.z) > 0.1) expect(a.sun.intensity).toBeLessThan(0.01);
      }
    }
  });
  it('the light comes from where the sun is: west = -x, south = +z', () => {
    expect(lookFor({ elevation: 20, azimuth: 270 }, 'clear').sun.direction.x).toBeLessThan(-0.9);
    expect(lookFor({ elevation: 20, azimuth: 180 }, 'clear').sun.direction.z).toBeGreaterThan(0.9);
  });
  it('rain and fog are grey and limit the view; fog the most', () => {
    const [rain, fog] = [lookFor(sun(30), 'rain').overcast!, lookFor(sun(30), 'fog').overcast!];
    expect(fog.far).toBeLessThan(rain.far);
    for (const o of [rain, fog]) expect(Math.max(...o.color) - Math.min(...o.color)).toBeLessThan(0.1);
    expect(lum(lookFor(sun(-30), 'fog').overcast!.color)).toBeLessThan(0.05); // fog at night does not glow
  });
});

describe('?time= and ?weather=', () => {
  it('reads every documented value; anything else is the default', () => {
    expect(parseTime('noon')).toEqual({ kind: 'noon' });
    expect(parseTime('game')).toEqual({ kind: 'game' });
    expect(parseTime('22:05')).toEqual({ kind: 'fixed', minutes: 1325 });
    expect(parseTime('7:30')).toEqual({ kind: 'fixed', minutes: 450 });
    for (const bad of [null, undefined, '', 'midnight', '24:00', '12:60', '12', '-1:00', '12:00pm']) expect(parseTime(bad), String(bad)).toEqual({ kind: 'real' });
    expect([parseWeather('rain'), parseWeather('fog'), parseWeather('clear')]).toEqual(['rain', 'fog', 'clear']);
    for (const bad of [null, undefined, '', 'snow', 'RAIN']) expect(parseWeather(bad), String(bad)).toBe('clear');
  });

  it('real time follows the clock, a fixed time and noon stand still, a game day takes 24 minutes', () => {
    const start = at('2026-12-15T20:00:00Z'); // 12:00 in Seattle
    let t = start;
    const env = (v: string | null) => createEnvironment({ time: parseTime(v), weather: 'clear' }, () => t);
    const [real, fixed, noon, fast] = [env(null), env('22:00'), env('noon'), env('game')];
    const times = () => [real, fixed, noon, fast].map((e) => e.info().time);
    expect(times()).toEqual(['12:00', '22:00', '12:00', '12:00']);
    t = start + 6 * 60_000;
    expect(times()).toEqual(['12:06', '22:00', '12:00', '18:00']);
    t = start + 24 * 60_000;
    expect(fast.info().time).toBe('12:00');
    expect([real.info().lamps, fixed.info().lamps, noon.info().lamps]).toEqual([false, true, false]);
    expect(createEnvironment({ time: { kind: 'noon' }, weather: 'rain' }).info().lamps).toBe(true);
    expect(noon.look()).toMatchObject({ ambient: { intensity: 0.7 }, sun: { intensity: 1.2 }, overcast: null });
  });

  it('a game day has 24 hours also on the days the clocks change, and noon stays at noon (review PR15 round 4 finding 5)', () => {
    for (const day of ['2026-03-07T20:00:00Z', '2026-10-31T19:00:00Z']) { // 12:00 in Seattle, the day before
      let t = at(day);
      const env = createEnvironment({ time: { kind: 'game' }, weather: 'clear' }, () => t);
      const noon = env.info().sunElevation, shown: string[] = [];
      for (let m = 0; m <= 48; m++, t += 60_000) if (m % 24 === 0 || (m >= 13 && m <= 16)) shown.push(env.info().time);
      expect(shown, day).toEqual(['12:00', '01:00', '02:00', '03:00', '04:00', '12:00', '12:00']);
      t = at(day) + 24 * 60_000;
      expect(Math.abs(env.info().sunElevation - noon), day).toBeLessThan(1);
    }
  });

  it('only the page reads the environment: no scene, car or physics file can depend on the weather', () => {
    const readers: string[] = [];
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/from '[^']*\/environment'|createEnvironment/.test(readFileSync(p, 'utf8'))) readers.push(name);
      }
    };
    walk(join(__dirname, '../../src'));
    expect(readers.sort()).toEqual(['environment.ts', 'index.ts', 'main.ts', 'shell.ts']);
  });
});
