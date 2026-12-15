import { describe, expect, it } from "vitest";
import { changedSteps, describeChange, describeSteps, stepMapping, type EditState } from "./changes";
import type { Pattern, Step } from "./pattern";
import { duplicateStep, insertStep, linkMotors, moveStep, NO_ADJUSTMENTS, removeStep, updateStep } from "./transform";

const pulse = (power: number, durationMs: number): Step => ({ motor1: power, motor2: power, durationMs });
const pattern: Pattern = {
  version: 1,
  name: "Double tap",
  description: "Two quick taps.",
  steps: [pulse(1, 80), pulse(0, 90), pulse(0.5, 80)],
};
const state = (next: Pattern, adjustments = NO_ADJUSTMENTS, source = pattern): EditState => ({
  pattern: next,
  adjustments,
  source: { pattern: source },
});

describe("describeSteps", () => {
  it.each([
    ["a strength drag", updateStep(pattern, 0, { motor1: 0.6, motor2: 0.6 }), "step 1 strength"],
    ["one motor", updateStep(pattern, 2, { motor2: 0.9 }), "step 3 motor 2"],
    ["a duration", updateStep(pattern, 1, { durationMs: 120 }), "step 2 duration"],
    ["both at once", updateStep(pattern, 0, { motor1: 0.2, motor2: 0.2, durationMs: 10 }), "step 1"],
    ["a new pulse", insertStep(pattern, 1, pulse(1, 150)), "adding a pulse"],
    ["a new pause", insertStep(pattern, 3, pulse(0, 100)), "adding a pause"],
    ["a duplicate", duplicateStep(pattern, 0), "adding a pulse"],
    ["a deletion", removeStep(pattern, 1), "deleting step 2"],
    ["a move", moveStep(pattern, 0, 2), "moving a step"],
  ])("names %s", (_, next, expected) => expect(describeSteps(pattern.steps, next.steps)).toBe(expected));

  it("names a change to several steps", () => {
    const uneven: Pattern = { ...pattern, steps: [{ motor1: 1, motor2: 0, durationMs: 50 }, { motor1: 0, motor2: 1, durationMs: 50 }] };
    expect(describeSteps(uneven.steps, linkMotors(uneven).steps)).toBe("several steps");
  });
});

describe("describeChange", () => {
  it("names opening another pattern", () => {
    const other = { ...pattern, name: "Endgame" };
    expect(describeChange(state(pattern), state(other, NO_ADJUSTMENTS, other))).toBe("opening “Endgame”");
  });

  it("names a revert", () => {
    const edited = updateStep(pattern, 0, { durationMs: 200 });
    expect(describeChange(state(edited, { intensity: 0.5, speed: 1 }), state(pattern))).toBe("revert");
  });

  it("names the whole-pattern sliders and the text fields", () => {
    expect(describeChange(state(pattern), state(pattern, { intensity: 0.8, speed: 1 }))).toBe("intensity");
    expect(describeChange(state(pattern), state(pattern, { intensity: 1, speed: 1.5 }))).toBe("speed");
    expect(describeChange(state(pattern), state({ ...pattern, name: "Tap tap" }))).toBe("rename");
    expect(describeChange(state(pattern), state({ ...pattern, description: "" }))).toBe("description");
  });

  it("falls through to the steps", () => {
    expect(describeChange(state(pattern), state(updateStep(pattern, 1, { durationMs: 60 })))).toBe("step 2 duration");
  });
});

describe("changedSteps", () => {
  const steps = pattern.steps;
  it.each([
    ["one value", updateStep(pattern, 1, { durationMs: 60 }).steps, [1]],
    ["an added step", insertStep(pattern, 2, pulse(1, 150)).steps, [2]],
    ["a duplicate", duplicateStep(pattern, 0).steps, [1]],
    ["two swapped neighbours", moveStep(pattern, 0, 1).steps, [0, 1]],
    ["a deleted step", removeStep(pattern, 1).steps, []],
    ["nothing", steps, []],
  ])("points at %s", (_, after, expected) => expect(changedSteps(steps, after)).toEqual(expected));

  it("points at nothing when most of the pattern changed", () => {
    const four = [...steps, pulse(0.3, 40)];
    expect(changedSteps(four, four.map((step) => ({ ...step, durationMs: step.durationMs + 1 })))).toEqual([]);
  });
});

describe("stepMapping", () => {
  const steps = pattern.steps;
  it("keeps every step in place when nothing changed", () => {
    expect(stepMapping(steps, steps)).toEqual([0, 1, 2]);
  });

  it("marks an inserted step as new and shifts the rest", () => {
    expect(stepMapping(steps, insertStep(pattern, 1, pulse(0.2, 30)).steps)).toEqual([0, -1, 1, 2]);
  });

  it("follows the steps after a deletion", () => {
    expect(stepMapping(steps, removeStep(pattern, 0).steps)).toEqual([1, 2]);
  });

  it("follows a moved step", () => {
    const mapping = stepMapping(steps, moveStep(pattern, 0, 2).steps);
    expect(mapping).toEqual([1, 2, 0]);
  });

  it("treats a step edited in place as the same step", () => {
    expect(stepMapping(steps, updateStep(pattern, 1, { durationMs: 200 }).steps)).toEqual([0, 1, 2]);
  });
});
