import type { Pattern } from "./pattern";

export interface Segment {
  readonly startMs: number;
  readonly durationMs: number;
  readonly motor1: number;
  readonly motor2: number;
}

/** Chromium rejects a single vibration effect longer than 5 seconds. */
export const MAX_BROWSER_EFFECT_MS = 5000;

/** Turns steps into timed browser effects, splitting steps that are too long for one effect. */
export function toSegments(pattern: Pattern): Segment[] {
  const segments: Segment[] = [];
  let startMs = 0;
  for (const { motor1, motor2, durationMs } of pattern.steps) {
    for (let remaining = durationMs; remaining > 0; remaining -= MAX_BROWSER_EFFECT_MS) {
      const segmentMs = Math.min(remaining, MAX_BROWSER_EFFECT_MS);
      segments.push({ startMs, durationMs: segmentMs, motor1, motor2 });
      startMs += segmentMs;
    }
  }
  return segments;
}

/** Picks a round spacing that gives a time axis at most 8 intervals. */
export function tickIntervalMs(totalMs: number): number {
  const choices = [50, 100, 200, 500, 1000, 2000, 5000, 10_000, 20_000, 50_000];
  return choices.find((interval) => totalMs / interval <= 8) ?? 100_000;
}
