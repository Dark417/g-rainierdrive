// P10-F4-T1: the speed / throttle -> sound mapping, and the audio module without and with a (fake) AudioContext.
import { describe, expect, it } from 'vitest';
import { createCarAudio, mixFor, type AudioMix } from '../../src/engine/audio';

const at = (speed: number, throttle: number, city = 0): AudioMix => mixFor({ speed, topSpeed: 30, throttle, city });
const KEYS = Object.keys(at(0, 0)) as (keyof AudioMix)[];
const IN = { speed: 10, topSpeed: 30, throttle: 1, city: 0.5 };

describe('sound mapping (P10-F4-T1)', () => {
  it('never falls as speed, throttle or city rises', () => {
    for (let k = 0; k < 100; k++) {
      for (const [a, b] of [
        [at(k * 0.3, 0.3), at((k + 1) * 0.3, 0.3)],
        [at(12, k / 100), at(12, (k + 1) / 100)],
        [at(12, 0.5, k / 100), at(12, 0.5, (k + 1) / 100)],
      ]) for (const key of KEYS) expect(b[key], key).toBeGreaterThanOrEqual(a[key]);
    }
    expect(at(30, 0).engineHz).toBeGreaterThan(2 * at(0, 0).engineHz);
    expect(at(10, 1).engineGain).toBeGreaterThan(at(10, 0).engineGain);
    expect(at(30, 0).windGain).toBeGreaterThan(at(15, 0).windGain);
  });

  it('is silent wind at rest, and stays in range for any input', () => {
    expect(at(0, 0).windGain).toBe(0);
    expect(at(0, 0).cityGain).toBe(0);
    const max = at(30, 1, 1);
    for (const speed of [-50, 0, 30, 900, NaN]) {
      for (const t of [-1, 0, 1, 7, NaN]) {
        const m = at(speed, t, t);
        for (const key of KEYS) {
          expect(m[key], `${key} at ${speed}, ${t}`).toBeGreaterThanOrEqual(0);
          expect(m[key], `${key} at ${speed}, ${t}`).toBeLessThanOrEqual(max[key]);
        }
        for (const g of ['engineGain', 'windGain', 'cityGain'] as const) expect(m[g]).toBeLessThanOrEqual(1);
      }
    }
    expect(at(-10, 0)).toEqual(at(10, 0));
  });
});

/** Just enough of Web Audio to see what the module sets. */
function fakeContext() {
  const param = () => ({ value: 0, setTargetAtTime(v: number) { this.value = v; } });
  const node = () => ({ connect() {}, start() {}, gain: param(), frequency: param(), Q: param(), type: '' });
  const gains: ReturnType<typeof node>[] = [];
  const ctx = {
    state: 'suspended', currentTime: 0, sampleRate: 100, destination: {},
    createGain() { const g = node(); gains.push(g); return g; },
    createOscillator: node, createBiquadFilter: node, createBufferSource: node,
    createBuffer: (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
    async resume() { this.state = 'running'; },
    async suspend() { this.state = 'suspended'; },
    async close() { this.state = 'closed'; },
  };
  return { ctx: ctx as unknown as AudioContext, master: () => gains[0].gain.value };
}

describe('car audio', () => {
  it('does nothing, and does not throw, without an AudioContext (Node)', () => {
    const a = createCarAudio(0.2);
    a.update(IN);
    a.start();
    a.setMuted(true);
    a.setPaused(true);
    expect(a.state()).toMatchObject({ running: false, muted: true, volume: 0.2 });
    a.dispose();
  });

  it('runs only after start; mute sets the master to 0 and back; a hidden tab pauses it; a key while hidden does not wake it', () => {
    const f = fakeContext();
    let made = 0;
    const a = createCarAudio(0.2, () => (made++, f.ctx));
    a.update(IN);
    expect(a.state().running).toBe(false);
    expect(made).toBe(0);
    a.start();
    a.start();
    expect(made).toBe(1);
    expect(a.state()).toMatchObject({ running: true, muted: false, mix: mixFor(IN) });
    expect(f.master()).toBe(0.2);
    a.setMuted(true);
    expect(f.master()).toBe(0);
    a.setMuted(false);
    expect(f.master()).toBe(0.2);
    a.setPaused(true);
    a.start();
    expect(a.state().running).toBe(false);
    a.setPaused(false);
    expect(a.state().running).toBe(true);
    a.dispose();
    a.start();
    expect(a.state().running).toBe(false);
  });

  it('muted before the first key stays silent when it starts', () => {
    const f = fakeContext();
    const a = createCarAudio(0.2, () => f.ctx);
    a.setMuted(true);
    a.start();
    expect(f.master()).toBe(0);
  });
});
