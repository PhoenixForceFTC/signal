import { LIMITS, totalDurationMs, type Pattern, type Step } from "./pattern";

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
 * How much time the timeline shows: the pattern plus a fifth or 150 ms, whichever is more,
 * rounded up. The pattern fills most of the plot, and the space after it is wide enough to
 * add or draw a new step and to drag the last step further out.
 */
export function viewDurationMs(totalMs: number): number {
  const target = Math.max(totalMs * 1.2, totalMs + 150);
  const step = target <= 1000 ? 50 : target <= 5000 ? 250 : 1000;
  return Math.max(200, Math.ceil(target / step) * step);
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

export interface DropTarget {
  /** Pass to moveStep as `to`. Equal to `from` when the step would not move. */
  readonly index: number;
  /** Where to draw the insertion mark, in the time of the pattern as it is now. */
  readonly markerMs: number;
}

/**
 * Where a step dragged sideways would land. The step goes after every other step whose middle
 * is left of the pointer, so it moves once the pointer passes halfway across a neighbour.
 */
export function dropTarget(pattern: Pattern, from: number, pointerMs: number): DropTarget {
  const starts = stepStarts(pattern);
  let index = 0;
  pattern.steps.forEach((step, i) => {
    if (i !== from && (starts[i] ?? 0) + step.durationMs / 2 < pointerMs) index += 1;
  });
  // The boundary in today's layout where the step would be inserted. Moving right puts it
  // after the step now at `index`; staying or moving left puts it before the step at `index`.
  const boundary = index > from ? index + 1 : index;
  const markerMs = starts[boundary] ?? totalDurationMs(pattern);
  return { index, markerMs };
}
