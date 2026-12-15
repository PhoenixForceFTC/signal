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
    // New steps copy their neighbours, so a duplicate and an added step look the same here.
    // Either way, what Undo takes back is one added step.
    const added = after[first];
    if (!added) return "adding a step";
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

/**
 * Matches each step of `after` to the step of `before` it came from, or -1 for a new step,
 * as the longest common run of identical steps. Lets the timeline slide steps from where
 * they were to where they are after an insert, delete, move or undo.
 */
export function stepMapping(before: readonly Step[], after: readonly Step[]): number[] {
  const rows = before.length + 1;
  const cols = after.length + 1;
  // lengths[i][j]: longest common subsequence of before[i..] and after[j..].
  const lengths = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = before.length - 1; i >= 0; i -= 1) {
    for (let j = after.length - 1; j >= 0; j -= 1) {
      const row = lengths[i] as number[];
      const next = lengths[i + 1] as number[];
      row[j] = sameStep(before[i], after[j]) ? (next[j + 1] ?? 0) + 1 : Math.max(next[j] ?? 0, row[j + 1] ?? 0);
    }
  }
  const mapping = new Array<number>(after.length).fill(-1);
  let i = 0;
  let j = 0;
  while (i < before.length && j < after.length) {
    if (sameStep(before[i], after[j])) {
      mapping[j] = i;
      i += 1;
      j += 1;
    } else if ((lengths[i + 1]?.[j] ?? 0) >= (lengths[i]?.[j + 1] ?? 0)) i += 1;
    else j += 1;
  }
  // A moved step is identical but out of order: pair it with an unused identical step.
  const used = new Set(mapping.filter((from) => from !== -1));
  mapping.forEach((from, index) => {
    if (from !== -1) return;
    const match = before.findIndex((step, candidate) => !used.has(candidate) && sameStep(step, after[index]));
    if (match !== -1) {
      mapping[index] = match;
      used.add(match);
    }
  });
  // A step edited in place (same position, same count) is still the same step.
  if (before.length === after.length) {
    mapping.forEach((from, index) => {
      if (from === -1 && !used.has(index)) {
        mapping[index] = index;
        used.add(index);
      }
    });
  }
  return mapping;
}
