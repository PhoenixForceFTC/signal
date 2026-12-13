import { describe, expect, it } from "vitest";
import { longestRun, newSeed, randomInt, seededRandom, shuffle, shuffleLimitingRuns } from "./random";

describe("seededRandom", () => {
  it("gives the same sequence for the same seed, and a different one for another", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    const c = seededRandom(43);
    const first = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(first);
    expect(Array.from({ length: 5 }, c)).not.toEqual(first);
  });

  it("stays in [0, 1) and is roughly uniform", () => {
    const random = seededRandom(7);
    const buckets = [0, 0, 0, 0];
    for (let i = 0; i < 40_000; i++) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      const bucket = Math.floor(value * 4);
      buckets[bucket] = (buckets[bucket] ?? 0) + 1;
    }
    for (const count of buckets) expect(count).toBeGreaterThan(9_500);
  });
});

it("randomInt includes both ends", () => {
  const random = seededRandom(1);
  const seen = new Set(Array.from({ length: 500 }, () => randomInt(random, 3, 5)));
  expect([...seen].sort()).toEqual([3, 4, 5]);
});

it("newSeed gives 32-bit whole numbers", () => {
  const seed = newSeed();
  expect(Number.isInteger(seed)).toBe(true);
  expect(seed).toBeGreaterThanOrEqual(0);
  expect(seed).toBeLessThan(2 ** 32);
});

describe("shuffle", () => {
  it("keeps every item and leaves the input alone", () => {
    const items = [1, 2, 3, 4, 5, 6];
    const result = shuffle(items, seededRandom(9));
    expect([...result].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("puts each item first about equally often", () => {
    const random = seededRandom(3);
    const firsts = [0, 0, 0];
    for (let i = 0; i < 9_000; i++) {
      const first = shuffle([0, 1, 2], random)[0] ?? 0;
      firsts[first] = (firsts[first] ?? 0) + 1;
    }
    for (const count of firsts) expect(count).toBeGreaterThan(2_700);
  });
});

describe("runs", () => {
  it("measures the longest run", () => {
    expect(longestRun([])).toBe(0);
    expect(longestRun(["a"])).toBe(1);
    expect(longestRun(["a", "b", "b", "b", "a"])).toBe(3);
  });

  it("limits runs when that is possible", () => {
    const items = ["a", "a", "a", "a", "b", "b", "b", "b", "c", "c", "c", "c"];
    for (let seed = 0; seed < 50; seed++) {
      const result = shuffleLimitingRuns(items, seededRandom(seed), 2);
      expect(longestRun(result)).toBeLessThanOrEqual(2);
      expect([...result].sort()).toEqual(items);
    }
  });

  it("returns its best attempt when the limit cannot be met", () => {
    const result = shuffleLimitingRuns(["a", "a", "a", "a", "b"], seededRandom(1), 1);
    expect(result).toHaveLength(5);
  });
});
