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
