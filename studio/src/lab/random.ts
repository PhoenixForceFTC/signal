/**
 * Seeded randomness for SIGNAL Lab. Every random choice in a session comes from its seed, which
 * is saved with the data, so any trial order can be reproduced and checked later.
 * Not for security: only for unpredictable-to-the-participant orders.
 */

export type Random = () => number;

/** Mulberry32: a small, fast generator with a 32-bit seed. Returns numbers in [0, 1). */
export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A new seed from the browser's crypto source, or Math.random where that is missing. */
export function newSeed(): number {
  const crypto = globalThis.crypto;
  if (crypto?.getRandomValues) return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  return Math.floor(Math.random() * 4294967296);
}

/** A whole number from min to max, both included. */
export function randomInt(random: Random, min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

/** A shuffled copy (Fisher–Yates). The input is not changed. */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const temp = result[i] as T;
    result[i] = result[j] as T;
    result[j] = temp;
  }
  return result;
}

/** The length of the longest run of equal neighbours, such as 3 for a, b, b, b, c. */
export function longestRun<T>(items: readonly T[]): number {
  let longest = items.length > 0 ? 1 : 0;
  let run = 1;
  for (let i = 1; i < items.length; i++) {
    run = items[i] === items[i - 1] ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  return longest;
}

/**
 * Shuffles so that no item appears more than `maxRun` times in a row, which would let a
 * participant guess. Tries fresh shuffles from the same generator, so the result still depends
 * only on the seed. Returns the best order found if the limit cannot be met (for example when
 * one item makes up most of the list).
 */
export function shuffleLimitingRuns<T>(items: readonly T[], random: Random, maxRun = 2, attempts = 200): T[] {
  let best = shuffle(items, random);
  for (let i = 0; i < attempts && longestRun(best) > maxRun; i++) {
    const next = shuffle(items, random);
    if (longestRun(next) < longestRun(best)) best = next;
  }
  return best;
}
