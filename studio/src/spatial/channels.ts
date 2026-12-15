import { totalDurationMs, type Pattern } from "../domain/pattern";
import { stepIndexAt, stepStarts } from "../domain/timeline";

/**
 * What the two rumble motors are doing at one moment, for the spatial view.
 *
 * During playback this is the step under the preview engine's playhead, read from the same
 * `elapsedMs` the timeline draws its playhead from, so both always show the same instant.
 * When stopped it is the selected step, so the controller mirrors whatever is being edited.
 */
export interface ChannelState {
  /** Motor 1 power, 0 to 1. Usually the heavy motor in the left grip. */
  readonly motor1: number;
  /** Motor 2 power, 0 to 1. Usually the light motor in the right grip. */
  readonly motor2: number;
  /** The step shown, or -1 when there is none (past the end). */
  readonly index: number;
  readonly count: number;
  /** When that step starts and ends, in the played (exported) pattern's time. */
  readonly startMs: number;
  readonly endMs: number;
  /** True while the preview engine is playing. */
  readonly playing: boolean;
  /** The playhead, or null when stopped. */
  readonly elapsedMs: number | null;
}

export function channelState(played: Pattern, elapsedMs: number | null, selected: number): ChannelState {
  const starts = stepStarts(played);
  const playing = elapsedMs !== null;
  const index = playing ? stepIndexAt(played, elapsedMs) : Math.min(Math.max(selected, 0), played.steps.length - 1);
  const step = played.steps[index];
  const startMs = step ? (starts[index] ?? 0) : totalDurationMs(played);
  return {
    motor1: step?.motor1 ?? 0,
    motor2: step?.motor2 ?? 0,
    index: step ? index : -1,
    count: played.steps.length,
    startMs,
    endMs: startMs + (step?.durationMs ?? 0),
    playing,
    elapsedMs,
  };
}

/** The two motors, as the spatial view places and describes them. Controllers differ. */
export const MOTORS = [
  { key: "motor1", name: "Motor 1", side: "Left grip", character: "Heavy, slower" },
  { key: "motor2", name: "Motor 2", side: "Right grip", character: "Light, faster" },
] as const;

/**
 * How often a running motor sends out a ripple. The heavy motor's are further apart, so the two
 * channels read differently even at the same strength. A purely visual rhythm: the real motor
 * runs continuously for the whole step.
 */
export const RIPPLE_INTERVAL_MS = { motor1: 180, motor2: 120 } as const;

/**
 * How many ripples a motor should start between two frames: one at the step's onset, then one
 * every `intervalMs` while the step lasts. Times are in the played pattern's time, so ripples
 * stay locked to the playhead rather than to the frame rate.
 */
export function ripplesDue(previousMs: number, nowMs: number, startMs: number, endMs: number, intervalMs: number): number {
  if (nowMs <= previousMs || intervalMs <= 0) return 0;
  const from = Math.max(previousMs, startMs - 1e-6);
  const to = Math.min(nowMs, endMs - 1e-6);
  if (to < from) return 0;
  // Emission k happens at startMs + k * intervalMs. Count those in (from, to].
  const first = Math.max(0, Math.floor((from - startMs) / intervalMs) + 1);
  const last = Math.floor((to - startMs) / intervalMs);
  return Math.max(0, last - first + 1);
}
