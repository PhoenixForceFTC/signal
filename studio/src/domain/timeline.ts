import { LIMITS, type Pattern, type Step } from "./pattern";

/** When each step starts, in milliseconds from the start of the pattern. */
export function stepStarts(pattern: Pattern): number[] {
  const starts: number[] = [];
  let time = 0;
  for (const step of pattern.steps) {
    starts.push(time);
    time += step.durationMs;
  }
  return starts;
}

/** The step playing at a moment, or -1 outside the pattern. */
export function stepIndexAt(pattern: Pattern, ms: number): number {
  if (ms < 0) return -1;
  let end = 0;
  for (const [index, step] of pattern.steps.entries()) {
    end += step.durationMs;
    if (ms < end) return index;
  }
  return -1;
}

/**
 * How much time the timeline shows. A little longer than the pattern,
 * so the end of the last step can be dragged further out.
 */
export function viewDurationMs(totalMs: number): number {
  const target = totalMs * 1.25;
  const step = target <= 1000 ? 100 : target <= 5000 ? 500 : 1000;
  return Math.max(500, Math.ceil(target / step) * step);
}

/** Picks a round spacing that gives a time axis at most 8 intervals. */
export function tickIntervalMs(totalMs: number): number {
  const choices = [50, 100, 200, 500, 1000, 2000, 5000, 10_000, 20_000, 50_000];
  return choices.find((interval) => totalMs / interval <= 8) ?? 100_000;
}

/** Rounds to the nearest multiple of `increment`. An increment of 1 or less only rounds to whole numbers. */
export function snap(value: number, increment: number): number {
  return increment <= 1 ? Math.round(value) : Math.round(value / increment) * increment;
}

/** A step duration from a drag or a typed value: snapped, at least 1 ms, at most the spec limit. */
export function toDuration(ms: number, snapMs: number, maxMs: number = LIMITS.durationMs): number {
  const snapped = snap(ms, snapMs);
  return Math.min(maxMs, LIMITS.durationMs, Math.max(snapMs > 1 ? snapMs : 1, snapped));
}

/**
 * Motor power from a vertical position in a lane: the top is full power, the bottom is off.
 * `snapPercent` 5 gives 0, 0.05, 0.1 and so on.
 */
export function powerFromPosition(offsetY: number, laneHeight: number, snapPercent: number): number {
  const raw = 1 - offsetY / laneHeight;
  const percent = snap(Math.min(1, Math.max(0, raw)) * 100, snapPercent);
  return Math.min(100, Math.max(0, percent)) / 100;
}

export type StepKind = "pulse" | "pause";

export function stepKind(step: Step): StepKind {
  return step.motor1 === 0 && step.motor2 === 0 ? "pause" : "pulse";
}

/**
 * Converts a moment in one pattern to the same moment in another pattern with the same steps
 * at different durations. Used to draw the playhead of the exported (sped up or slowed down)
 * pattern on the timeline of the steps being edited.
 */
export function mapTime(from: Pattern, to: Pattern, ms: number): number {
  const index = stepIndexAt(from, ms);
  const fromStep = from.steps[index];
  const toStep = to.steps[index];
  if (!fromStep || !toStep) return ms <= 0 ? 0 : to.steps.reduce((sum, step) => sum + step.durationMs, 0);
  const fromStart = stepStarts(from)[index] ?? 0;
  const toStart = stepStarts(to)[index] ?? 0;
  return toStart + ((ms - fromStart) / fromStep.durationMs) * toStep.durationMs;
}
