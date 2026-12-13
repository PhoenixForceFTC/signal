import { randomInt, seededRandom, shuffle, shuffleLimitingRuns } from "./random";
import type { Settings, TestKind } from "./session";

/** One trial to present, before anything happens. */
export interface PlannedTrial {
  readonly trialNumber: number;
  readonly practice: boolean;
  readonly patternId: string;
  /** Reaction test only. */
  readonly foreperiodMs: number | null;
}

/** Foreperiods are rounded to this, so they read cleanly in the data. Still far too fine to anticipate. */
export const FOREPERIOD_STEP_MS = 10;

/**
 * The full, randomised trial list for a session. The same seed and settings always give the same
 * list, so a session's order can be checked afterwards.
 *
 * - Recognition: every chosen pattern `repetitions` times, shuffled so no pattern comes more
 *   than twice in a row. Practice trials come first, drawn as a separate shuffle.
 * - Reaction: `repetitions` test trials, each with a random pattern and a random wait drawn
 *   uniformly from the range, so neither what nor when can be predicted.
 */
export function planTrials(kind: TestKind, settings: Settings, seed: number): PlannedTrial[] {
  const random = seededRandom(seed);
  const ids = settings.patternIds;
  if (ids.length === 0) return [];

  const practiceIds = takeCycling(shuffle(ids, random), settings.practiceTrials);
  let testIds: string[];
  if (kind === "recognition") {
    testIds = shuffleLimitingRuns(
      ids.flatMap((id) => Array<string>(settings.repetitions).fill(id)),
      random,
    );
  } else {
    // Balanced across patterns, then shuffled: random order, but every pattern is used.
    testIds = shuffleLimitingRuns(takeCycling(shuffle(ids, random), settings.repetitions), random);
  }

  const foreperiod = () => {
    if (kind !== "reaction") return null;
    const steps = Math.floor((settings.foreperiodMaxMs - settings.foreperiodMinMs) / FOREPERIOD_STEP_MS);
    return settings.foreperiodMinMs + randomInt(random, 0, steps) * FOREPERIOD_STEP_MS;
  };

  const all = [
    ...practiceIds.map((patternId) => ({ practice: true, patternId })),
    ...testIds.map((patternId) => ({ practice: false, patternId })),
  ];
  return all.map((trial, index) => ({ ...trial, trialNumber: index + 1, foreperiodMs: foreperiod() }));
}

/** The first `count` items, starting again from the beginning when the list runs out. */
function takeCycling<T>(items: readonly T[], count: number): T[] {
  return Array.from({ length: count }, (_, i) => items[i % items.length] as T);
}
