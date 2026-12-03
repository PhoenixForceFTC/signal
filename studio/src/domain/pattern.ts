/**
 * The SIGNAL pattern format, version 1. No React, no browser APIs.
 * The written contract is /spec/v1; tests check that this file agrees with it.
 */

export interface Step {
  /** Power for FTC rumble motor 1, 0 to 1. */
  readonly motor1: number;
  /** Power for FTC rumble motor 2, 0 to 1. */
  readonly motor2: number;
  readonly durationMs: number;
}

export interface Pattern {
  readonly version: 1;
  readonly name: string;
  readonly description: string;
  readonly steps: readonly Step[];
}

/** SIGNAL's own limits. The FTC SDK itself only limits power (0 to 1) and needs duration >= 0. */
export const LIMITS = {
  nameLength: 60,
  descriptionLength: 280,
  steps: 64,
  durationMs: 10_000,
} as const;

export type ParseResult =
  | { readonly ok: true; readonly pattern: Pattern }
  | { readonly ok: false; readonly errors: readonly string[] };

/** Checks unknown data against the v1 format. Returns every problem, not just the first. */
export function validatePattern(input: unknown): ParseResult {
  if (!isRecord(input)) return { ok: false, errors: ["Pattern must be a JSON object."] };

  // A different version may have different fields, so other errors would only mislead.
  if (input.version !== 1) {
    return { ok: false, errors: [`Unsupported version: ${JSON.stringify(input.version)}. Expected 1.`] };
  }

  const errors = unknownFields(input, ["version", "name", "description", "steps"], "Pattern");
  const { name, description, steps } = input;

  if (typeof name !== "string" || name.trim() === "") {
    errors.push("Name is required.");
  } else if (characterCount(name) > LIMITS.nameLength) {
    errors.push(`Name must be at most ${LIMITS.nameLength} characters.`);
  }

  if (typeof description !== "string") {
    errors.push("Description must be text (it may be empty).");
  } else if (characterCount(description) > LIMITS.descriptionLength) {
    errors.push(`Description must be at most ${LIMITS.descriptionLength} characters.`);
  }

  const validSteps: Step[] = [];
  if (!Array.isArray(steps) || steps.length < 1 || steps.length > LIMITS.steps) {
    errors.push(`Pattern must have 1 to ${LIMITS.steps} steps.`);
  } else {
    steps.forEach((step: unknown, index) => {
      const result = validateStep(step, `Step ${index + 1}`);
      if (Array.isArray(result)) errors.push(...result);
      else validSteps.push(result);
    });
  }

  if (errors.length > 0 || typeof name !== "string" || typeof description !== "string") {
    return { ok: false, errors };
  }
  return { ok: true, pattern: { version: 1, name, description, steps: validSteps } };
}

/** Returns the step, or the list of problems with it. */
function validateStep(input: unknown, label: string): Step | string[] {
  if (!isRecord(input)) return [`${label} must be an object.`];

  const errors = unknownFields(input, ["motor1", "motor2", "durationMs"], label);
  const { motor1, motor2, durationMs } = input;

  if (!isNumberBetween(motor1, 0, 1)) errors.push(`${label}: motor1 must be a number from 0 to 1.`);
  if (!isNumberBetween(motor2, 0, 1)) errors.push(`${label}: motor2 must be a number from 0 to 1.`);
  if (!isNumberBetween(durationMs, 1, LIMITS.durationMs) || !Number.isInteger(durationMs)) {
    errors.push(`${label}: durationMs must be a whole number from 1 to ${LIMITS.durationMs}.`);
  }

  if (errors.length > 0) return errors;
  return { motor1: motor1 as number, motor2: motor2 as number, durationMs: durationMs as number };
}

/** Reads SIGNAL JSON text. */
export function parsePattern(json: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, errors: ["This file is not valid JSON."] };
  }
  return validatePattern(data);
}

/** Writes SIGNAL JSON text. Field order is fixed, so equal patterns give identical files. */
export function serializePattern(pattern: Pattern): string {
  const ordered = {
    version: pattern.version,
    name: pattern.name,
    description: pattern.description,
    steps: pattern.steps.map(({ motor1, motor2, durationMs }) => ({ motor1, motor2, durationMs })),
  };
  return JSON.stringify(ordered, null, 2) + "\n";
}

export function totalDurationMs(pattern: Pattern): number {
  return pattern.steps.reduce((total, step) => total + step.durationMs, 0);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumberBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && value >= min && value <= max;
}

function unknownFields(value: Record<string, unknown>, allowed: string[], label: string): string[] {
  return Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .map((key) => `${label} has an unknown field: "${key}".`);
}

/** Counts code points, as JSON Schema does, so an emoji is one character and not two. */
function characterCount(text: string): number {
  return [...text].length;
}
