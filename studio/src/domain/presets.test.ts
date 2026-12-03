import { expect, it } from "vitest";
import { totalDurationMs, validatePattern } from "./pattern";
import { BLANK, PRESETS } from "./presets";

it("every preset and the blank pattern are valid", () => {
  for (const pattern of [...PRESETS, BLANK]) expect(validatePattern(pattern)).toMatchObject({ ok: true });
});

it("every preset has its own name", () => {
  expect(new Set(PRESETS.map((pattern) => pattern.name)).size).toBe(PRESETS.length);
});

it("no two presets have the same steps", () => {
  const shapes = PRESETS.map((pattern) => JSON.stringify(pattern.steps));
  expect(new Set(shapes).size).toBe(PRESETS.length);
});

it("no two presets differ only in strength", () => {
  // Rhythm = the duration and on/off state of each step. Strength alone is hard to feel.
  const rhythm = PRESETS.map((pattern) =>
    pattern.steps.map((step) => `${step.durationMs}${step.motor1 + step.motor2 > 0 ? "+" : "-"}`).join(),
  );
  expect(new Set(rhythm).size).toBe(PRESETS.length);
});

it("presets stay short enough to use during a match", () => {
  for (const pattern of PRESETS) expect(totalDurationMs(pattern)).toBeLessThanOrEqual(1500);
});

it("the presets are the published list", () => {
  expect(PRESETS.map((pattern) => pattern.name)).toEqual([
    "Short tap",
    "Double tap",
    "Triple tap",
    "Action completed",
    "Action failed",
    "Attention required",
    "Object acquired",
    "Object released",
    "Shooter ready",
    "Mechanism jammed",
    "Heartbeat",
    "Endgame",
  ]);
});
