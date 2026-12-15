import type { Pattern, Step } from "./pattern";
import type { Adjustments } from "./transform";

/** The parts of an editing state that a change can touch. Studio's undo history stores these. */
export interface EditState {
  readonly pattern: Pattern;
  readonly adjustments: Adjustments;
  readonly source: { readonly pattern: Pattern };
}

/**
 * A few plain words naming what changed from `before` to `after`, so Undo and Redo can say
 * what they will do: "Undo step 2 strength". Deterministic, so the label always matches the data.
 */
export function describeChange(before: EditState, after: EditState): string {
  if (after.source.pattern !== before.source.pattern) return `opening “${after.source.pattern.name}”`;

  const reset = after.adjustments.intensity === 1 && after.adjustments.speed === 1;
  if (after.pattern === after.source.pattern && before.pattern !== after.pattern && reset) return "revert";

  const intensity = before.adjustments.intensity !== after.adjustments.intensity;
  const speed = before.adjustments.speed !== after.adjustments.speed;
  if (intensity && speed) return "intensity and speed";
  if (intensity) return "intensity";
  if (speed) return "speed";

  if (before.pattern.name !== after.pattern.name) return "rename";
  if (before.pattern.description !== after.pattern.description) return "description";
  return describeSteps(before.pattern.steps, after.pattern.steps);
}

/** What changed between two step lists, in a few words. */
export function describeSteps(before: readonly Step[], after: readonly Step[]): string {
  const first = firstDifference(before, after);
  if (after.length === before.length + 1) {
    const added = after[first];
    if (!added) return "adding a step";
    const previous = after[first - 1];
    if (previous && sameStep(previous, added)) return `duplicating step ${first}`;
    return added.motor1 === 0 && added.motor2 === 0 ? "adding a pause" : "adding a pulse";
  }
  if (after.length === before.length - 1) return `deleting step ${first + 1}`;
  if (after.length !== before.length) return "steps";

  const changed = before.flatMap((step, index) => (sameStep(step, after[index]) ? [] : [index]));
  if (changed.length === 0) return "no change";
  if (changed.length > 1) return sameSteps(before, after) ? "moving a step" : "several steps";

  const index = changed[0] ?? 0;
  const from = before[index] as Step;
  const to = after[index] as Step;
  const timing = from.durationMs !== to.durationMs;
  const motor1 = from.motor1 !== to.motor1;
  const motor2 = from.motor2 !== to.motor2;
  const what =
    timing && (motor1 || motor2) ? "" : timing ? " duration" : motor1 && motor2 ? " strength" : motor1 ? " motor 1" : " motor 2";
  return `step ${index + 1}${what}`;
}

function sameStep(a: Step | undefined, b: Step | undefined): boolean {
  return a !== undefined && b !== undefined && a.motor1 === b.motor1 && a.motor2 === b.motor2 && a.durationMs === b.durationMs;
}

function firstDifference(a: readonly Step[], b: readonly Step[]): number {
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) if (!sameStep(a[index], b[index])) return index;
  return length;
}

/** The same steps, perhaps in another order. */
function sameSteps(a: readonly Step[], b: readonly Step[]): boolean {
  const key = (step: Step) => `${step.motor1}/${step.motor2}/${step.durationMs}`;
  return a.map(key).sort().join() === b.map(key).sort().join();
}

/**
 * Which steps of `after` an edit changed, so the interface can point at them.
 * A new step is reported; a deleted one cannot be (it is gone). Changes to many steps at
 * once, such as linking the motors, report none, since highlighting everything says nothing.
 */
export function changedSteps(before: readonly Step[], after: readonly Step[]): number[] {
  if (after.length === before.length + 1) {
    const index = firstDifference(before, after);
    return index < after.length ? [index] : [];
  }
  if (after.length !== before.length) return [];
  const changed = after.flatMap((step, index) => (sameStep(before[index], step) ? [] : [index]));
  return changed.length <= 2 ? changed : [];
}
