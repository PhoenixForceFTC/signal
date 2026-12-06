import { describe, expect, it } from "vitest";
import type { Pattern, Step } from "./pattern";
import { toSegments, toToneChanges, toVibrationPattern, VIBRATION_LIMITS } from "./playback";

function pattern(...steps: [number, number, number][]): Pattern {
  const list: Step[] = steps.map(([motor1, motor2, durationMs]) => ({ motor1, motor2, durationMs }));
  return { version: 1, name: "Test", description: "", steps: list };
}

it("gives each step a start time and splits steps longer than 5 seconds", () => {
  const segments = toSegments(pattern([1, 0, 100], [0, 1, 6000]));
  expect(segments).toEqual([
    { startMs: 0, durationMs: 100, motor1: 1, motor2: 0 },
    { startMs: 100, durationMs: 5000, motor1: 0, motor2: 1 },
    { startMs: 5100, durationMs: 1000, motor1: 0, motor2: 1 },
  ]);
});

describe("toVibrationPattern", () => {
  it("keeps pulse and pause timing", () => {
    expect(toVibrationPattern(pattern([1, 1, 100], [0, 0, 50], [0.4, 0, 200])).pattern).toEqual([100, 50, 200]);
  });

  it("vibrates fully for any power, on either motor", () => {
    expect(toVibrationPattern(pattern([0.05, 0, 80], [0, 0, 40], [0, 0.3, 80])).pattern).toEqual([80, 40, 80]);
  });

  it("joins neighbouring steps of the same kind, since strength cannot change", () => {
    expect(toVibrationPattern(pattern([1, 1, 100], [0.5, 0.5, 100], [0, 0, 50], [0, 0, 50], [1, 0, 30])).pattern).toEqual([
      200, 100, 30,
    ]);
  });

  it("starts with a 0 ms buzz when the pattern starts with a pause", () => {
    expect(toVibrationPattern(pattern([0, 0, 300], [1, 1, 100])).pattern).toEqual([0, 300, 100]);
  });

  it("drops a trailing pause", () => {
    expect(toVibrationPattern(pattern([1, 1, 100], [0, 0, 500])).pattern).toEqual([100]);
  });

  it("sends nothing for a pattern of pauses only", () => {
    expect(toVibrationPattern(pattern([0, 0, 100], [0, 0, 100]))).toEqual({ pattern: [], truncated: false });
  });

  it("splits a vibration longer than the browser's per-entry limit", () => {
    expect(toVibrationPattern(pattern([1, 1, 10_000], [1, 1, 10_000], [1, 1, 500])).pattern).toEqual([
      10_000, 0, 10_000, 0, 500,
    ]);
  });

  it("cuts a pattern that needs more entries than the browser allows, and says so", () => {
    const steps: [number, number, number][] = Array.from({ length: 64 }, () => [1, 1, 10_000]);
    const plan = toVibrationPattern(pattern(...steps));
    expect(plan.truncated).toBe(true);
    expect(plan.pattern.length).toBeLessThanOrEqual(VIBRATION_LIMITS.entries);
    expect(plan.pattern.length % 2).toBe(1); // Ends on a vibration, not a pause.
  });
});

describe("toToneChanges", () => {
  it("lists each change in power per motor and falls silent at the end", () => {
    expect(toToneChanges(pattern([1, 0.5, 100], [1, 0, 50], [0, 0, 50]))).toEqual({
      motor1: [
        { atMs: 0, level: 1 },
        { atMs: 150, level: 0 },
      ],
      motor2: [
        { atMs: 0, level: 0.5 },
        { atMs: 100, level: 0 },
      ],
    });
  });

  it("leaves out a motor that never runs", () => {
    expect(toToneChanges(pattern([0.8, 0, 100])).motor2).toEqual([]);
  });
});
