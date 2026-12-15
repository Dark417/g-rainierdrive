// Review PR12 round 4 finding 3: `Array.every()` skips holes, so a sparse `visualSize` or `plan` passed the check.
import { describe, expect, it } from 'vitest';
import { checkVehicleSnapshot } from '../../src/engine/traffic/snapshot-check';

const car = () => ({
  id: 1, edgeId: 0, dir: 1, lane: 0, position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 0, color: 0,
  modelId: 'toyota-camry', body: 'sedan', visualSize: [1.8, 1.4, 4.8], s: 0, cruise: 10, offset: 0, blockedSec: 0,
  plan: [{ edgeId: 1, dir: 1 }, { edgeId: 0, dir: -1 }],
});
const snap = (c: object) => ({ rng: 1, nextId: 2, spawnCooldown: 0, cars: [c] });

describe('checkVehicleSnapshot', () => {
  it('accepts a full car', () => {
    expect(checkVehicleSnapshot(snap(car()), 2)).toBeNull();
  });

  it('refuses a sparse visualSize', () => {
    const vs: number[] = [1.8, 1.4, 4.8];
    delete vs[1];
    expect(checkVehicleSnapshot(snap({ ...car(), visualSize: vs }), 2)).toMatch(/visualSize/);
  });

  it('refuses a sparse plan', () => {
    const plan = [{ edgeId: 1, dir: 1 }, { edgeId: 0, dir: -1 }];
    delete (plan as unknown[])[0];
    expect(checkVehicleSnapshot(snap({ ...car(), plan }), 2)).toMatch(/plan/);
  });
});
