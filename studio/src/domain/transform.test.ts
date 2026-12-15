import { describe, expect, it } from "vitest";
import { validatePattern, type Pattern } from "./pattern";
import {
  applyAdjustments,
  duplicateStep,
  insertStep,
  insertSuggested,
  linkMotors,
  motorsLinked,
  moveStep,
  removeStep,
  setStepKind,
  suggestStep,
  updateStep,
} from "./transform";

const a = { motor1: 1, motor2: 0.5, durationMs: 100 };
const b = { motor1: 0, motor2: 0, durationMs: 75 };
const c = { motor1: 0.333, motor2: 1, durationMs: 1 };
const pattern: Pattern = { version: 1, name: "Test", description: "", steps: [a, b, c] };

describe("applyAdjustments", () => {
  it("changes nothing at 100% and 1x", () => {
    expect(applyAdjustments(pattern, { intensity: 1, speed: 1 })).toEqual(pattern);
  });

  it("scales power and time", () => {
    expect(applyAdjustments(pattern, { intensity: 0.5, speed: 2 }).steps).toEqual([
      { motor1: 0.5, motor2: 0.25, durationMs: 50 },
      { motor1: 0, motor2: 0, durationMs: 38 },
      { motor1: 0.17, motor2: 0.5, durationMs: 1 },
    ]);
  });

  it("keeps exact power when only speed changes", () => {
    expect(applyAdjustments(pattern, { intensity: 1, speed: 2 }).steps[2]?.motor1).toBe(0.333);
  });

  it("leaves an over-long step for validation to report", () => {
    const long = updateStep(pattern, 0, { durationMs: 8000 });
    const slowed = applyAdjustments(long, { intensity: 1, speed: 0.5 });
    expect(slowed.steps[0]?.durationMs).toBe(16_000);
    expect(validatePattern(slowed).ok).toBe(false);
  });
});

describe("step editing", () => {
  it("inserts", () => expect(insertStep(pattern, 1, c).steps).toEqual([a, c, b, c]));
  it("updates", () => expect(updateStep(pattern, 1, { motor1: 1 }).steps).toEqual([a, { ...b, motor1: 1 }, c]));
  it("removes", () => expect(removeStep(pattern, 1).steps).toEqual([a, c]));
  it("keeps the last step", () => expect(removeStep({ ...pattern, steps: [a] }, 0).steps).toEqual([a]));
  it("moves down", () => expect(moveStep(pattern, 0, 1).steps).toEqual([b, a, c]));
  it("moves up", () => expect(moveStep(pattern, 2, 0).steps).toEqual([c, a, b]));
  it("ignores moves past the ends", () => {
    expect(moveStep(pattern, 0, -1).steps).toEqual([a, b, c]);
    expect(moveStep(pattern, 2, 3).steps).toEqual([a, b, c]);
  });
  it("never changes the original", () => {
    moveStep(pattern, 0, 2);
    removeStep(pattern, 0);
    expect(pattern.steps).toEqual([a, b, c]);
  });
});

describe("motor linking and duplicating", () => {
  it("duplicates right after the original", () => expect(duplicateStep(pattern, 0).steps).toEqual([a, a, b, c]));
  it("ignores a missing step", () => expect(duplicateStep(pattern, 9)).toBe(pattern));
  it("knows when motors are linked", () => {
    expect(motorsLinked(pattern)).toBe(false);
    expect(motorsLinked(linkMotors(pattern))).toBe(true);
  });
  it("links at the stronger power", () => {
    expect(linkMotors(pattern).steps[0]).toEqual({ motor1: 1, motor2: 1, durationMs: 100 });
  });
});

describe("suggested new steps", () => {
  const taps: Pattern = {
    version: 1,
    name: "Taps",
    description: "",
    steps: [
      { motor1: 0.6, motor2: 0.4, durationMs: 80 },
      { motor1: 0, motor2: 0, durationMs: 90 },
      { motor1: 0.9, motor2: 0.9, durationMs: 60 },
    ],
  };

  it("copies the nearest pulse before the insertion point", () => {
    expect(suggestStep(taps, 3, "pulse")).toEqual({ motor1: 0.9, motor2: 0.9, durationMs: 60 });
    expect(suggestStep(taps, 2, "pulse")).toEqual({ motor1: 0.6, motor2: 0.4, durationMs: 80 });
  });

  it("looks forward when nothing comes before", () => {
    expect(suggestStep(taps, 0, "pulse")).toEqual({ motor1: 0.6, motor2: 0.4, durationMs: 80 });
    expect(suggestStep(taps, 0, "pause")).toEqual({ motor1: 0, motor2: 0, durationMs: 90 });
  });

  it("falls back to a 150 ms pulse or a 100 ms pause", () => {
    const one: Pattern = { ...taps, steps: [{ motor1: 1, motor2: 1, durationMs: 200 }] };
    expect(suggestStep(one, 1, "pause")).toEqual({ motor1: 0, motor2: 0, durationMs: 100 });
    const silent: Pattern = { ...taps, steps: [{ motor1: 0, motor2: 0, durationMs: 200 }] };
    expect(suggestStep(silent, 0, "pulse")).toEqual({ motor1: 1, motor2: 1, durationMs: 150 });
  });

  it("inserts the suggestion as a new step, leaving the rest alone", () => {
    const next = insertSuggested(taps, 1, "pause");
    expect(next.steps).toHaveLength(4);
    expect(next.steps[1]).toEqual({ motor1: 0, motor2: 0, durationMs: 90 });
    expect(next.steps[2]).toBe(taps.steps[1]);
    expect(validatePattern(next).ok).toBe(true);
  });

  it("returns a copy, never a shared step", () => {
    expect(suggestStep(taps, 1, "pulse")).not.toBe(taps.steps[0]);
  });
});

describe("setStepKind", () => {
  const pattern: Pattern = {
    version: 1,
    name: "Mixed",
    description: "",
    steps: [
      { motor1: 0.7, motor2: 0.7, durationMs: 120 },
      { motor1: 0, motor2: 0, durationMs: 60 },
    ],
  };

  it("makes a pulse a pause and keeps its length", () => {
    expect(setStepKind(pattern, 0, "pause").steps[0]).toEqual({ motor1: 0, motor2: 0, durationMs: 120 });
  });

  it("gives a pause the strength of the nearest pulse", () => {
    expect(setStepKind(pattern, 1, "pulse").steps[1]).toEqual({ motor1: 0.7, motor2: 0.7, durationMs: 60 });
  });

  it("does nothing when the step is already that kind", () => {
    expect(setStepKind(pattern, 0, "pulse")).toBe(pattern);
  });
});
