import type { Pattern, Step } from "./pattern";
import type { StepKind } from "./timeline";

export interface Adjustments {
  /** Multiplies every motor power. 0.1 to 1, so it can never clip. */
  readonly intensity: number;
  /** 2 plays twice as fast. 0.5 to 2. */
  readonly speed: number;
}

export const NO_ADJUSTMENTS: Adjustments = { intensity: 1, speed: 1 };

/**
 * Applies overall intensity and speed to every step.
 * Slowing down can push a step over the duration limit. That is not clamped, because clamping
 * would silently change the rhythm. Validate the result before exporting it.
 */
export function applyAdjustments(pattern: Pattern, { intensity, speed }: Adjustments): Pattern {
  if (intensity === 1 && speed === 1) return pattern;
  return {
    ...pattern,
    steps: pattern.steps.map((step) => ({
      motor1: intensity === 1 ? step.motor1 : roundPower(step.motor1 * intensity),
      motor2: intensity === 1 ? step.motor2 : roundPower(step.motor2 * intensity),
      durationMs: Math.max(1, Math.round(step.durationMs / speed)),
    })),
  };
}

export function insertStep(pattern: Pattern, index: number, step: Step): Pattern {
  return { ...pattern, steps: pattern.steps.toSpliced(index, 0, step) };
}

export function updateStep(pattern: Pattern, index: number, change: Partial<Step>): Pattern {
  return {
    ...pattern,
    steps: pattern.steps.map((step, i) => (i === index ? { ...step, ...change } : step)),
  };
}

/** A pattern needs at least one step, so removing the last one does nothing. */
export function removeStep(pattern: Pattern, index: number): Pattern {
  if (pattern.steps.length === 1) return pattern;
  return { ...pattern, steps: pattern.steps.filter((_, i) => i !== index) };
}

/** Moves a step. Moves past either end do nothing. */
export function moveStep(pattern: Pattern, from: number, to: number): Pattern {
  const step = pattern.steps[from];
  if (!step || to < 0 || to >= pattern.steps.length) return pattern;
  return { ...pattern, steps: pattern.steps.toSpliced(from, 1).toSpliced(to, 0, step) };
}

/** Two decimals keeps exported code readable. */
function roundPower(power: number): number {
  return Math.round(power * 100) / 100;
}

/** Puts a copy of a step right after it. */
export function duplicateStep(pattern: Pattern, index: number): Pattern {
  const step = pattern.steps[index];
  return step ? insertStep(pattern, index + 1, step) : pattern;
}

/** True when every step drives both motors at the same power. */
export function motorsLinked(pattern: Pattern): boolean {
  return pattern.steps.every((step) => step.motor1 === step.motor2);
}

/** Drives both motors at the stronger of the two powers, step by step. */
export function linkMotors(pattern: Pattern): Pattern {
  if (motorsLinked(pattern)) return pattern;
  return {
    ...pattern,
    steps: pattern.steps.map((step) => {
      const power = Math.max(step.motor1, step.motor2);
      return { ...step, motor1: power, motor2: power };
    }),
  };
}

/** What a new pulse or pause is when nothing nearby suggests otherwise. */
const FALLBACK: Record<StepKind, Step> = {
  pulse: { motor1: 1, motor2: 1, durationMs: 150 },
  pause: { motor1: 0, motor2: 0, durationMs: 100 },
};

const isPause = (step: Step) => step.motor1 === 0 && step.motor2 === 0;

/**
 * A sensible new step to insert at `index`: a copy of the nearest step of the same kind,
 * looking back first, then forward. Piano rolls do the same with the last note's length,
 * so a new tap in a run of 80 ms taps is already 80 ms.
 */
export function suggestStep(pattern: Pattern, index: number, kind: StepKind): Step {
  const matches = (step: Step) => (kind === "pause" ? isPause(step) : !isPause(step));
  for (let i = index - 1; i >= 0; i -= 1) {
    const step = pattern.steps[i];
    if (step && matches(step)) return { ...step };
  }
  for (let i = index; i < pattern.steps.length; i += 1) {
    const step = pattern.steps[i];
    if (step && matches(step)) return { ...step };
  }
  return { ...FALLBACK[kind] };
}

/** Inserts a suggested pulse or pause at `index`, so it becomes step `index`. */
export function insertSuggested(pattern: Pattern, index: number, kind: StepKind): Pattern {
  return insertStep(pattern, index, suggestStep(pattern, index, kind));
}

/**
 * Turns a step into a pulse or a pause, keeping its duration. A pause that becomes a pulse
 * takes its strength from the nearest pulse, so the change sounds like the rest of the pattern.
 */
export function setStepKind(pattern: Pattern, index: number, kind: StepKind): Pattern {
  const step = pattern.steps[index];
  if (!step || (kind === "pause") === isPause(step)) return pattern;
  if (kind === "pause") return updateStep(pattern, index, { motor1: 0, motor2: 0 });
  const { motor1, motor2 } = suggestStep({ ...pattern, steps: pattern.steps.toSpliced(index, 1) }, index, "pulse");
  return updateStep(pattern, index, { motor1, motor2 });
}
