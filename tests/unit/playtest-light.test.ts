// P10-F3-T3: the light shots of the browser play-test pick dusk and night from the sun on the run's date.
import { describe, expect, it } from 'vitest';
import { CHECKPOINTS, clockWhenSunBelow } from '../../tools/playtest/browser';
import { parseTime, seattleInstant, sunAt } from '../../src/games/rainier-drive/environment';

const minutes = (hhmm: string) => {
  const t = parseTime(hhmm);
  if (t.kind !== 'fixed') throw new Error(`not a clock time: ${hhmm}`);
  return t.minutes;
};

describe('browser play-test light shots (P10-F3-T3)', () => {
  it('has noon, dusk, night and rain shots, last in the list (each one reloads the page)', () => {
    const light = CHECKPOINTS.filter((c) => c.light);
    expect(light.map((c) => `${c.light!.time}/${c.light!.weather}`)).toEqual(['noon/clear', 'dusk/clear', 'night/clear', 'noon/rain']);
    expect(CHECKPOINTS.slice(-light.length).every((c) => c.light)).toBe(true);
  });

  for (const [season, iso] of [['winter', '2026-12-30T20:00:00Z'], ['summer', '2026-06-21T19:00:00Z']] as const) {
    it(`dusk and night are real clock times with the sun below the horizon (${season})`, () => {
      const now = Date.parse(iso);
      const dusk = clockWhenSunBelow(now, -3);
      const night = clockWhenSunBelow(now, -15);
      expect(minutes(dusk)).toBeGreaterThan(12 * 60);
      expect(minutes(night)).toBeGreaterThan(minutes(dusk));
      const duskSun = sunAt(seattleInstant(now, minutes(dusk))).elevation;
      expect(duskSun).toBeLessThanOrEqual(-3);
      expect(duskSun).toBeGreaterThan(-4); // the first such minute, not later
      expect(sunAt(seattleInstant(now, minutes(night))).elevation).toBeLessThanOrEqual(-12); // dark; in June Seattle may stop near -15
    });
  }
});
