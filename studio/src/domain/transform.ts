import type { Pattern, Step } from "./pattern";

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
