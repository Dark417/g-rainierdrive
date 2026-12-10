import { describe, expect, it } from 'vitest';
import { createLoopCore, SIM_DT, type ControlInput } from '../../src/engine/core';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

function harness(fpsCap = 0) {
  let steps = 0;
  let renders = 0;
  let cap = fpsCap;
  const trace: number[] = [];
  let i = 0;
  const core = createLoopCore({
    stepper: { step: (inp) => { steps++; trace.push(inp.throttle); } },
    readInput: () => ({ ...NONE, throttle: i++ }),
    render: () => { renders++; },
    fpsCap: () => cap,
  });
  return { core, get steps() { return steps; }, get renders() { return renders; }, trace, setCap: (c: number) => { cap = c; } };
}

describe('createLoopCore', () => {
  it('60 frames of 1/60 s give 60 steps', () => {
    const h = harness();
    for (let k = 0; k < 60; k++) h.core.frame(1 / 60);
    expect(h.steps).toBe(60);
    expect(h.renders).toBe(60);
  });

  it('one dt of 1 s is clamped to 0.25 s of steps', () => {
    const h = harness();
    h.core.frame(1);
    expect(h.steps).toBeLessThanOrEqual(Math.ceil(0.25 / SIM_DT));
    expect(h.steps).toBeGreaterThan(0);
  });

  it('stepManually(n) matches n loop steps', () => {
    const a = harness();
    const b = harness();
    for (let k = 0; k < 10; k++) a.core.frame(SIM_DT);
    b.core.stepManually(10);
    expect(b.trace).toEqual(a.trace);
  });

  it('fpsCap 30 renders about 30 times a second while physics stays at 60', () => {
    const h = harness(30);
    for (let k = 0; k < 60; k++) h.core.frame(1 / 60);
    expect(h.steps).toBe(60);
    expect(h.renders).toBeGreaterThanOrEqual(29);
    expect(h.renders).toBeLessThanOrEqual(31);
  });

  it('passes an alpha in [0, 1) to render', () => {
    const alphas: number[] = [];
    const core = createLoopCore({ stepper: { step() {} }, readInput: () => NONE, render: (a) => alphas.push(a), fpsCap: () => 0 });
    core.frame(SIM_DT * 1.5);
    expect(alphas[0]).toBeCloseTo(0.5, 6);
  });
});

// Regression for evaluator finding B1 (reports/eval/P0.md): with real, slightly uneven frame timestamps the 30 fps cap
// rendered at 20 to 23 fps with 33/50 ms judder. Written by the planner.
describe('fps cap with real-world frame timestamps (B1)', () => {
  function run(cap: number, hz: number, seconds: number, stamp: (t: number, i: number) => number) {
    let steps = 0;
    const renderTimes: number[] = [];
    let now = 0;
    const core = createLoopCore({
      stepper: { step: () => { steps++; } },
      readInput: () => NONE,
      render: () => renderTimes.push(now),
      fpsCap: () => cap,
    });
    let prev = stamp(0, 0);
    const n = Math.round(hz * seconds);
    for (let i = 1; i <= n; i++) {
      now = stamp(i / hz, i);
      core.frame(now - prev);
      prev = now;
    }
    const gaps = renderTimes.slice(1).map((t, i) => t - renderTimes[i]).sort((a, b) => a - b);
    return { fps: renderTimes.length / seconds, p95: gaps[Math.floor(gaps.length * 0.95)], stepsPerSecond: steps / seconds };
  }
  const rounded = (t: number) => Math.round(t * 10000) / 10000; // 0.1 ms, as performance.now() often gives
  const jitter = (t: number, i: number) => t + (((i * 7919) % 5) - 2) * 0.0001; // deterministic, within +-0.2 ms

  it('cap 30 on a 60 Hz display with timestamps rounded to 0.1 ms renders 30 fps, evenly', () => {
    const r = run(30, 60, 10, rounded);
    expect(r.fps).toBeGreaterThanOrEqual(29);
    expect(r.fps).toBeLessThanOrEqual(31);
    expect(r.p95).toBeLessThanOrEqual(0.0345);
    expect(r.stepsPerSecond).toBeGreaterThanOrEqual(59);
    expect(r.stepsPerSecond).toBeLessThanOrEqual(61);
  });

  it('cap 30 on a 60 Hz display with +-0.2 ms jitter renders 30 fps, evenly', () => {
    const r = run(30, 60, 10, jitter);
    expect(r.fps).toBeGreaterThanOrEqual(29);
    expect(r.fps).toBeLessThanOrEqual(31);
    expect(r.p95).toBeLessThanOrEqual(0.0345);
  });

  it('cap 60 on a 60 Hz display renders every frame', () => {
    const r = run(60, 60, 10, jitter);
    expect(r.fps).toBeGreaterThanOrEqual(59);
  });

  it('cap 30 on a 144 Hz display stays between 28 and 31 fps', () => {
    const r = run(30, 144, 10, rounded);
    expect(r.stepsPerSecond).toBeGreaterThanOrEqual(59);
    expect(r.stepsPerSecond).toBeLessThanOrEqual(61);
    expect(r.fps).toBeGreaterThanOrEqual(28);
    expect(r.fps).toBeLessThanOrEqual(31);
  });

  it('cap 30 on a 120 Hz display renders 30 fps', () => {
    const r = run(30, 120, 10, rounded);
    expect(r.fps).toBeGreaterThanOrEqual(29);
    expect(r.fps).toBeLessThanOrEqual(31);
  });
});

// Evaluator round 2, N10 and N9 (reports/eval/P0.md): uneven timestamps gave 1, 2 or 3 physics steps per rendered frame.
describe('steps per rendered frame with real-world timestamps (N10)', () => {
  function run(cap: number, hz: number, seconds: number, stamp: (t: number, i: number) => number) {
    let steps = 0;
    let sinceRender = 0;
    const perRender: number[] = [];
    const alphas: number[] = [];
    const core = createLoopCore({
      stepper: { step: () => { steps++; sinceRender++; } },
      readInput: () => NONE,
      render: (a) => { perRender.push(sinceRender); sinceRender = 0; alphas.push(a); },
      fpsCap: () => cap,
    });
    let prev = stamp(0, 0);
    const n = Math.round(hz * seconds);
    for (let i = 1; i <= n; i++) {
      const now = stamp(i / hz, i);
      core.frame(now - prev);
      prev = now;
    }
    return { steps, perRender, alphas };
  }
  const rounded = (t: number) => Math.round(t * 10000) / 10000;
  const jitter = (t: number, i: number) => t + (((i * 7919) % 5) - 2) * 0.0001;

  for (const [name, stamp] of [['rounded to 0.1 ms', rounded], ['+-0.2 ms jitter', jitter]] as const) {
    it(`60 Hz, ${name}, cap 30: every rendered frame carries exactly 2 steps`, () => {
      const r = run(30, 60, 10, stamp);
      expect(new Set(r.perRender)).toEqual(new Set([2]));
      expect(Math.abs(r.steps - 600)).toBeLessThanOrEqual(1);
    });

    it(`60 Hz, ${name}, uncapped: every rendered frame carries exactly 1 step`, () => {
      const r = run(0, 60, 10, stamp);
      expect(new Set(r.perRender)).toEqual(new Set([1]));
      expect(Math.abs(r.steps - 600)).toBeLessThanOrEqual(1);
    });
  }

  it('one hour at 59.94 Hz and at 144 Hz does not drift from 60 steps a second', () => {
    for (const hz of [59.94, 144]) {
      const r = run(30, hz, 3600, jitter);
      expect(Math.abs(r.steps - 216000)).toBeLessThanOrEqual(3);
    }
  });

  it('alpha stays in [0, 1)', () => {
    const r = run(30, 144, 20, jitter);
    expect(Math.min(...r.alphas)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...r.alphas)).toBeLessThan(1);
  });
});
