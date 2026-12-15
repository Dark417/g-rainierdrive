/** The only allowed source of randomness (mulberry32). Same seed, same sequence; values in [0, 1). */
export function createRng(seed: number): () => number {
  return createRngWithState(seed).next;
}

/** `createRng` whose state can be read and set again, so a snapshot can resume the same sequence (F9 replay with traffic). */
export function createRngWithState(seed: number): { next: () => number; state(): number; setState(s: number): void } {
  let a = seed >>> 0;
  return {
    next: () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    state: () => a,
    setState(s) {
      a = s >>> 0;
    },
  };
}
