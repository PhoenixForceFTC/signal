/**
 * Motion maths for the public pages: curves, sequencing, and the envelope that keeps orange from
 * strobing. Plain functions with no DOM, so they can be tested. See docs/design/motion.md.
 */

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;

/** Fast start, long settle: for anything arriving. The CSS twin is `--ease-out`. */
export const easeOutExpo = (t: number): number => (t >= 1 ? 1 : 1 - 2 ** (-10 * clamp01(t)));
/** Slow start and end: for camera moves between two still views. */
export const easeInOutCubic = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
};

/** Where `t` is inside [start, end], as 0 to 1: one part of a longer sequence. */
export function segment(t: number, start: number, end: number): number {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp01((t - start) / (end - start));
}

/**
 * Follows a motor's level like a meter: a quick rise and a slower fall. Everything orange that a
 * pattern drives goes through this, so very short pulses cannot strobe: a 60 ms on-off stutter
 * becomes a flicker of the level, not a full flash.
 */
export function follow(current: number, target: number, dtMs: number, riseMs = 30, fallMs = 180): number {
  if (dtMs <= 0) return current;
  const tau = target > current ? riseMs : fallMs;
  if (tau <= 0) return target;
  return target + (current - target) * Math.exp(-dtMs / tau);
}

export interface LoopPosition {
  /** The playhead, or null between plays and at rest. */
  readonly elapsedMs: number | null;
  /** How far the latest play got: the playhead while playing, the full length afterwards. */
  readonly trailMs: number;
  /** Which play this is, from 0. Equal to `plays` once resting. */
  readonly play: number;
  readonly resting: boolean;
}

/** Where a "play a few times, then rest" loop is, `sinceStartMs` after it started. */
export function loopPosition(sinceStartMs: number, lengthMs: number, gapMs: number, plays: number): LoopPosition {
  const cycle = Math.max(1, lengthMs + gapMs);
  const play = Math.floor(Math.max(0, sinceStartMs) / cycle);
  if (play >= plays) return { elapsedMs: null, trailMs: lengthMs, play: plays, resting: true };
  const within = Math.max(0, sinceStartMs) - play * cycle;
  const playing = within < lengthMs;
  return { elapsedMs: playing ? within : null, trailMs: playing ? within : lengthMs, play, resting: false };
}

/**
 * The most flashes in any one second of a series of levels sampled every `dtMs`, counted the way
 * WCAG 2.3.1 counts them: a flash is a pair of opposing changes, each at least `threshold`.
 */
export function flashesPerSecond(levels: readonly number[], dtMs: number, threshold: number): number {
  const changes: number[] = [];
  let direction = 0;
  let low = levels[0] ?? 0;
  let high = low;
  let extreme = low;
  levels.forEach((level, index) => {
    const time = index * dtMs;
    if (direction === 0) {
      low = Math.min(low, level);
      high = Math.max(high, level);
      if (level - low >= threshold) {
        direction = 1;
        extreme = level;
        changes.push(time);
      } else if (high - level >= threshold) {
        direction = -1;
        extreme = level;
        changes.push(time);
      }
    } else if (direction === 1) {
      if (level > extreme) extreme = level;
      else if (extreme - level >= threshold) {
        direction = -1;
        extreme = level;
        changes.push(time);
      }
    } else if (level < extreme) extreme = level;
    else if (level - extreme >= threshold) {
      direction = 1;
      extreme = level;
      changes.push(time);
    }
  });
  let most = 0;
  changes.forEach((start, index) => {
    let count = 0;
    for (let j = index; j < changes.length && (changes[j] ?? Infinity) < start + 1000; j += 1) count += 1;
    most = Math.max(most, Math.floor(count / 2));
  });
  return most;
}
