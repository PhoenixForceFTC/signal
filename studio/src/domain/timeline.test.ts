import { describe, expect, it } from "vitest";
import type { Pattern } from "./pattern";
import {
  dropTarget,
  mapTime,
  powerFromPosition,
  snap,
  stepIndexAt,
  stepKind,
  stepStarts,
  tickIntervalMs,
  toDuration,
  viewDurationMs,
} from "./timeline";

const pattern: Pattern = {
  version: 1,
  name: "Test",
  description: "",
  steps: [
    { motor1: 1, motor2: 1, durationMs: 100 },
    { motor1: 0, motor2: 0, durationMs: 50 },
    { motor1: 0.5, motor2: 0, durationMs: 200 },
  ],
};

describe("positions in time", () => {
  it("finds where each step starts", () => expect(stepStarts(pattern)).toEqual([0, 100, 150]));

  it.each([
    [-1, -1],
    [0, 0],
    [99.9, 0],
    [100, 1],
    [349, 2],
    [350, -1],
  ])("at %d ms the active step is %d", (ms, index) => expect(stepIndexAt(pattern, ms)).toBe(index));
});

describe("timeline scale", () => {
  it.each([
    [80, 200],
    [250, 300],
    [320, 400],
    [800, 1000],
    [1500, 2000],
    [9000, 11_000],
  ])("a %d ms pattern shows %d ms", (total, view) => expect(viewDurationMs(total)).toBe(view));

  it.each([
    [320, 50],
    [1100, 200],
    [640_000, 100_000],
  ])("a %d ms view gets ticks every %d ms", (total, interval) => expect(tickIntervalMs(total)).toBe(interval));
});

describe("snapping", () => {
  it("rounds to the increment", () => {
    expect(snap(74, 50)).toBe(50);
    expect(snap(76, 50)).toBe(100);
    expect(snap(12.6, 1)).toBe(13);
  });

  it("keeps durations inside the allowed range", () => {
    expect(toDuration(-40, 10)).toBe(10);
    expect(toDuration(0.2, 1)).toBe(1);
    expect(toDuration(123, 10)).toBe(120);
    expect(toDuration(50_000, 10)).toBe(10_000);
    expect(toDuration(900, 10, 640)).toBe(640);
  });

  it("turns a position in a lane into power", () => {
    expect(powerFromPosition(0, 80, 5)).toBe(1);
    expect(powerFromPosition(80, 80, 5)).toBe(0);
    expect(powerFromPosition(30, 80, 5)).toBe(0.65);
    expect(powerFromPosition(30, 80, 1)).toBe(0.63);
    expect(powerFromPosition(-20, 80, 5)).toBe(1);
    expect(powerFromPosition(200, 80, 5)).toBe(0);
  });
});

it("tells pulses from pauses", () => {
  expect(pattern.steps.map(stepKind)).toEqual(["pulse", "pause", "pulse"]);
});

it("maps a moment between patterns with different step durations", () => {
  const twiceAsFast: Pattern = {
    ...pattern,
    steps: pattern.steps.map((step) => ({ ...step, durationMs: step.durationMs / 2 })),
  };
  expect(mapTime(twiceAsFast, pattern, 25)).toBe(50);
  expect(mapTime(twiceAsFast, pattern, 100)).toBe(200);
  expect(mapTime(twiceAsFast, pattern, -5)).toBe(0);
  expect(mapTime(twiceAsFast, pattern, 999)).toBe(350);
});

describe("dragging a step sideways", () => {
  // Steps: 0–100, 100–150, 150–350. Middles at 50, 125 and 250.
  it.each([
    { from: 0, pointer: 40, index: 0, markerMs: 0 },
    { from: 0, pointer: 130, index: 1, markerMs: 150 },
    { from: 0, pointer: 300, index: 2, markerMs: 350 },
    { from: 2, pointer: 10, index: 0, markerMs: 0 },
    { from: 2, pointer: 60, index: 1, markerMs: 100 },
    { from: 2, pointer: 9999, index: 2, markerMs: 150 },
    { from: 1, pointer: -50, index: 0, markerMs: 0 },
  ])("step $from dropped at $pointer ms goes to $index", ({ from, pointer, index, markerMs }) => {
    expect(dropTarget(pattern, from, pointer)).toEqual({ index, markerMs });
  });

  it("does not move a step that stays over its own place", () => {
    expect(dropTarget(pattern, 1, 120).index).toBe(1);
  });

  it("handles a single step", () => {
    const single: Pattern = { ...pattern, steps: [{ motor1: 1, motor2: 1, durationMs: 80 }] };
    expect(dropTarget(single, 0, 500)).toEqual({ index: 0, markerMs: 0 });
  });
});
