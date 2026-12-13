import { expect, it } from "vitest";
import { FOREPERIOD_STEP_MS, planTrials } from "./plan";
import { longestRun } from "./random";
import { DEFAULT_SETTINGS, type Settings } from "./session";

const ids = ["acquired", "released", "ready", "shot"];
const settings: Settings = { ...DEFAULT_SETTINGS, patternIds: ids, repetitions: 5, practiceTrials: 3 };

it("recognition presents every pattern equally often, after the practice trials", () => {
  const trials = planTrials("recognition", settings, 1);
  expect(trials).toHaveLength(3 + 4 * 5);
  expect(trials.slice(0, 3).every((trial) => trial.practice)).toBe(true);
  const test = trials.filter((trial) => !trial.practice);
  for (const id of ids) expect(test.filter((trial) => trial.patternId === id)).toHaveLength(5);
  expect(trials.map((trial) => trial.trialNumber)).toEqual(trials.map((_, index) => index + 1));
  expect(trials.every((trial) => trial.foreperiodMs === null)).toBe(true);
});

it("never repeats a pattern more than twice in a row in the test trials", () => {
  for (let seed = 0; seed < 100; seed++) {
    const test = planTrials("recognition", settings, seed).filter((trial) => !trial.practice);
    expect(longestRun(test.map((trial) => trial.patternId))).toBeLessThanOrEqual(2);
  }
});

it("is reproducible from the seed, and differs between seeds", () => {
  expect(planTrials("recognition", settings, 77)).toEqual(planTrials("recognition", settings, 77));
  const orders = new Set(Array.from({ length: 20 }, (_, seed) => planTrials("recognition", settings, seed).map((t) => t.patternId).join()));
  expect(orders.size).toBe(20);
});

it("reaction waits are random within the range, on a 10 ms grid, and not all the same", () => {
  const reaction = { ...settings, repetitions: 40, foreperiodMinMs: 1500, foreperiodMaxMs: 4000 };
  const trials = planTrials("reaction", reaction, 5);
  expect(trials).toHaveLength(43);
  const waits = trials.map((trial) => trial.foreperiodMs ?? -1);
  for (const wait of waits) {
    expect(wait).toBeGreaterThanOrEqual(1500);
    expect(wait).toBeLessThanOrEqual(4000);
    expect(wait % FOREPERIOD_STEP_MS).toBe(0);
  }
  expect(new Set(waits).size).toBeGreaterThan(30);
  // Spread across the range, so a participant cannot learn a rhythm.
  expect(Math.min(...waits)).toBeLessThan(2000);
  expect(Math.max(...waits)).toBeGreaterThan(3500);
});

it("reaction uses every chosen pattern", () => {
  const test = planTrials("reaction", { ...settings, repetitions: 8 }, 3).filter((trial) => !trial.practice);
  expect(new Set(test.map((trial) => trial.patternId))).toEqual(new Set(ids));
});

it("plans nothing without patterns", () => {
  expect(planTrials("recognition", { ...settings, patternIds: [] }, 1)).toEqual([]);
});
