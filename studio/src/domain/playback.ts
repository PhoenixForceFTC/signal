import type { Pattern } from "./pattern";

/**
 * Pure conversions from a pattern to what each preview output can play.
 * No browser APIs here: the adapters in /src/preview send these to the browser.
 * Intensity and speed are applied before this point (see applyAdjustments), so every
 * conversion receives the pattern exactly as it would be exported.
 */

export interface Segment {
  readonly startMs: number;
  readonly durationMs: number;
  readonly motor1: number;
  readonly motor2: number;
}

/** Chromium rejects a single controller effect longer than 5 seconds. */
export const MAX_BROWSER_EFFECT_MS = 5000;

/** Turns steps into timed controller effects, splitting steps that are too long for one effect. */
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

/**
 * Chromium's limits for navigator.vibrate (Blink NavigatorVibration): each entry is capped at
 * 10 seconds and a longer list is cut to 99 entries. Other browsers may differ; the spec lets them.
 */
export const VIBRATION_LIMITS = { entryMs: 10_000, entries: 99 } as const;

export interface VibrationPlan {
  /** For navigator.vibrate: vibrate, pause, vibrate, pause, ... in milliseconds. Empty if silent. */
  readonly pattern: number[];
  /** True when the pattern was too long for the browser and its end was cut off. */
  readonly truncated: boolean;
}

/**
 * Phone vibration is on or off. Any step with power on either motor vibrates fully; steps with
 * no power are silent. Neighbouring steps of the same kind are joined, because the motor cannot
 * show a change of strength anyway, and joining avoids a gap between them.
 */
export function toVibrationPattern(pattern: Pattern): VibrationPlan {
  // Alternating runs: even positions vibrate, odd positions are silent.
  const runs: number[] = [];
  for (const step of pattern.steps) {
    const on = step.motor1 > 0 || step.motor2 > 0;
    if (runs.length === 0 && !on) runs.push(0); // A leading pause needs a 0 ms buzz before it.
    const last = runs.length - 1;
    const lastIsOn = last % 2 === 0;
    if (last >= 0 && lastIsOn === on) runs[last] = (runs[last] ?? 0) + step.durationMs;
    else runs.push(step.durationMs);
  }

  // A run longer than the browser allows becomes several entries with 0 ms gaps between them.
  const entries: number[] = [];
  runs.forEach((run, index) => {
    let rest = run;
    const on = index % 2 === 0;
    while (on && rest > VIBRATION_LIMITS.entryMs) {
      entries.push(VIBRATION_LIMITS.entryMs, 0);
      rest -= VIBRATION_LIMITS.entryMs;
    }
    entries.push(rest);
  });

  const truncated = entries.length > VIBRATION_LIMITS.entries;
  const kept = entries.slice(0, VIBRATION_LIMITS.entries);
  // A trailing pause changes nothing a phone can feel.
  if (kept.length % 2 === 0) kept.pop();
  // Nothing to feel: send nothing, rather than [0], which browsers treat as "stop".
  return { pattern: kept.some((ms, i) => i % 2 === 0 && ms > 0) ? kept : [], truncated };
}

/** A change in loudness for one motor's tone, at a time from the start, in milliseconds. */
export interface ToneChange {
  readonly atMs: number;
  /** 0 to 1, the motor's power from that moment on. */
  readonly level: number;
}

/**
 * When each motor's tone changes loudness. A power held across several steps is one entry,
 * so the tone does not click between them. Each tone falls silent at the end of the pattern.
 */
export function toToneChanges(pattern: Pattern): { motor1: ToneChange[]; motor2: ToneChange[] } {
  const motor1: ToneChange[] = [];
  const motor2: ToneChange[] = [];
  let atMs = 0;
  for (const step of pattern.steps) {
    addChange(motor1, atMs, step.motor1);
    addChange(motor2, atMs, step.motor2);
    atMs += step.durationMs;
  }
  addChange(motor1, atMs, 0);
  addChange(motor2, atMs, 0);
  return { motor1, motor2 };
}

/** Tones start silent, so a first change to 0 is left out. */
function addChange(changes: ToneChange[], atMs: number, level: number) {
  if (level !== (changes.at(-1)?.level ?? 0)) changes.push({ atMs, level });
}
