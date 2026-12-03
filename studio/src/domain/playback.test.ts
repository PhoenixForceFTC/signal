import { expect, it } from "vitest";
import { toSegments } from "./playback";

it("gives each step a start time and splits steps longer than 5 seconds", () => {
  const segments = toSegments({
    version: 1,
    name: "Test",
    description: "",
    steps: [
      { motor1: 1, motor2: 0, durationMs: 100 },
      { motor1: 0, motor2: 1, durationMs: 6000 },
    ],
  });
  expect(segments).toEqual([
    { startMs: 0, durationMs: 100, motor1: 1, motor2: 0 },
    { startMs: 100, durationMs: 5000, motor1: 0, motor2: 1 },
    { startMs: 5100, durationMs: 1000, motor1: 0, motor2: 1 },
  ]);
});
