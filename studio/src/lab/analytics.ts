import type { DataSource, Session, Trial } from "./session";

/**
 * Descriptive analysis of SIGNAL Lab sessions. Deliberately simple: counts, means, medians,
 * spreads and confusion matrices. No significance tests and no causal claims. With the small
 * samples an FTC team can collect, these numbers describe what happened; they do not prove that
 * SIGNAL helps. See docs/research/lab.md.
 */

/** Responses faster than this are treated as anticipations, not reactions to the pattern. */
export const ANTICIPATION_MS = 100;

export interface Stats {
  readonly n: number;
  /** All null when n is 0. */
  readonly mean: number | null;
  readonly median: number | null;
  /** Sample standard deviation (n − 1). Null when n < 2. */
  readonly sd: number | null;
  readonly min: number | null;
  readonly max: number | null;
}

export function describe(values: readonly number[]): Stats {
  const n = values.length;
  if (n === 0) return { n, mean: null, median: null, sd: null, min: null, max: null };
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((sum, value) => sum + value, 0) / n;
  const at = (index: number) => sorted[index] as number; // Every index used is within 0..n-1.
  const middle = Math.floor(n / 2);
  const median = n % 2 === 1 ? at(middle) : (at(middle - 1) + at(middle)) / 2;
  const sd = n < 2 ? null : Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (n - 1));
  return { n, mean, median, sd, min: at(0), max: at(n - 1) };
}

export function median(values: readonly number[]): number | null {
  return describe(values).median;
}

/** (after − before) / before, in percent. Null when before is 0 or either is missing. */
export function percentChange(before: number | null, after: number | null): number | null {
  if (before === null || after === null || before === 0) return null;
  return ((after - before) / Math.abs(before)) * 100;
}

export interface Bin {
  /** Inclusive lower edge. */
  readonly from: number;
  /** Exclusive upper edge. */
  readonly to: number;
  readonly count: number;
}

/** Counts values into bins of equal width, starting at a multiple of the width. */
export function histogram(values: readonly number[], width: number): Bin[] {
  if (values.length === 0 || !(width > 0)) return [];
  const first = Math.floor(Math.min(...values) / width) * width;
  const last = Math.floor(Math.max(...values) / width) * width;
  const bins: Bin[] = [];
  for (let from = first; from <= last; from += width) {
    bins.push({ from, to: from + width, count: values.filter((value) => value >= from && value < from + width).length });
  }
  return bins;
}

// ---------- Data quality ----------

export interface TrialProblem {
  /** The trial number, or null for a problem with the session as a whole. */
  readonly trial: number | null;
  readonly message: string;
}

/**
 * Trials that should not be analysed as they are, and why. These are reported, never silently
 * dropped or corrected, so the researcher decides what to do with them.
 */
export function findTrialProblems(session: Session, knownPatternIds: readonly string[]): TrialProblem[] {
  const problems: TrialProblem[] = [];
  const known = new Set(knownPatternIds);
  const seen = new Set<number>();
  if (session.trials.length === 0) problems.push({ trial: null, message: "The session has no trials." });
  session.trials.forEach((trial, index) => {
    const at = trial.trialNumber;
    const add = (message: string) => problems.push({ trial: at, message });
    if (!Number.isInteger(at) || at < 1) add("The trial number is not a positive whole number.");
    if (seen.has(at)) add("The trial number appears more than once.");
    seen.add(at);
    const previous = session.trials[index - 1];
    if (previous && at <= previous.trialNumber) add("Trials are out of order.");
    if (!known.has(trial.patternId)) add(`Unknown pattern "${trial.patternId}".`);
    if (trial.status === "ok") {
      if (trial.response === null) add("Marked ok but has no response.");
      if (trial.responseTimeMs === null || !Number.isFinite(trial.responseTimeMs)) add("Marked ok but has no response time.");
      else if (trial.responseTimeMs < 0) add("The response time is negative.");
      else if (trial.responseTimeMs < ANTICIPATION_MS) add(`Faster than ${ANTICIPATION_MS} ms: probably an anticipation.`);
      else if (trial.responseTimeMs > session.settings.timeoutMs) add("Slower than the timeout, but marked ok.");
    }
    if (session.kind === "recognition" && trial.status === "ok" && trial.response !== null) {
      const expected = trial.response === trial.patternId;
      if (trial.correct !== expected) add("The correct flag does not match the response.");
      if (trial.response !== "unsure" && !known.has(trial.response)) add(`Unknown response "${trial.response}".`);
    }
    if (session.kind === "reaction" && trial.foreperiodMs === null) add("A reaction trial without a foreperiod.");
    if (trial.delivery === "rejected") add("The browser rejected the dispatch: the participant may have felt nothing.");
  });
  return problems;
}

/** Test trials (not practice) that are "ok" and have no problem, the ones used for timing. */
export function usableTrials(session: Session, knownPatternIds: readonly string[]): Trial[] {
  const bad = new Set(findTrialProblems(session, knownPatternIds).flatMap((problem) => (problem.trial === null ? [] : [problem.trial])));
  return session.trials.filter((trial) => !trial.practice && trial.status === "ok" && !bad.has(trial.trialNumber));
}

// ---------- Recognition ----------

export interface ConfusionMatrix {
  /** Presented pattern ids, in row order. */
  readonly presented: readonly string[];
  /** Response ids, in column order: the patterns, then "unsure" and "none". */
  readonly responses: readonly string[];
  /** counts[row][column]. */
  readonly counts: readonly (readonly number[])[];
}

/** Rows: what was presented. Columns: what the participant answered. Timeouts count as "none". */
export function confusionMatrix(trials: readonly Trial[], patternIds: readonly string[]): ConfusionMatrix {
  const responses = [...patternIds, "unsure", "none"];
  const counts = patternIds.map(() => responses.map(() => 0));
  for (const trial of trials) {
    const row = patternIds.indexOf(trial.patternId);
    const answer = trial.status === "timeout" || trial.response === null ? "none" : trial.response;
    const column = responses.indexOf(answer);
    const cells = counts[row];
    if (cells && column >= 0) cells[column] = (cells[column] ?? 0) + 1;
  }
  return { presented: patternIds, responses, counts };
}

export interface RecognitionSummary {
  readonly trials: number;
  readonly correct: number;
  /** correct / trials, 0 to 1. Null with no trials. */
  readonly accuracy: number | null;
  /** Response times of correct answers only. */
  readonly correctTimes: Stats;
  readonly perPattern: readonly { readonly patternId: string; readonly trials: number; readonly correct: number; readonly accuracy: number | null }[];
  readonly matrix: ConfusionMatrix;
  readonly excluded: number;
}

/**
 * Accuracy counts every test trial that ran to an answer or a timeout (a timeout is wrong).
 * Practice, aborted trials and trials with data problems are excluded and counted.
 */
export function summarizeRecognition(session: Session, knownPatternIds: readonly string[]): RecognitionSummary {
  const bad = new Set(findTrialProblems(session, knownPatternIds).flatMap((problem) => (problem.trial === null ? [] : [problem.trial])));
  const test = session.trials.filter((trial) => !trial.practice);
  const counted = test.filter((trial) => (trial.status === "ok" || trial.status === "timeout") && !bad.has(trial.trialNumber));
  const correct = counted.filter((trial) => trial.correct === true);
  const ids = session.settings.patternIds;
  return {
    trials: counted.length,
    correct: correct.length,
    accuracy: counted.length === 0 ? null : correct.length / counted.length,
    correctTimes: describe(correct.flatMap((trial) => (trial.responseTimeMs === null ? [] : [trial.responseTimeMs]))),
    perPattern: ids.map((patternId) => {
      const mine = counted.filter((trial) => trial.patternId === patternId);
      const right = mine.filter((trial) => trial.correct === true).length;
      return { patternId, trials: mine.length, correct: right, accuracy: mine.length === 0 ? null : right / mine.length };
    }),
    matrix: confusionMatrix(counted, ids),
    excluded: test.length - counted.length,
  };
}

// ---------- Reaction ----------

export interface ReactionSummary {
  readonly times: Stats;
  readonly early: number;
  readonly timeouts: number;
  /** Test trials not used for timing: early, timeout, aborted or with data problems. */
  readonly excluded: number;
  readonly distribution: readonly Bin[];
}

export function summarizeReaction(session: Session, knownPatternIds: readonly string[], binMs = 100): ReactionSummary {
  const test = session.trials.filter((trial) => !trial.practice);
  const usable = usableTrials(session, knownPatternIds);
  const times = usable.flatMap((trial) => (trial.responseTimeMs === null ? [] : [trial.responseTimeMs]));
  return {
    times: describe(times),
    early: test.filter((trial) => trial.status === "early").length,
    timeouts: test.filter((trial) => trial.status === "timeout").length,
    excluded: test.length - usable.length,
    distribution: histogram(times, binMs),
  };
}

// ---------- Across sessions ----------

/**
 * Splits sessions by data source. Measured and synthetic data are never analysed together:
 * callers get two separate lists and must label which they show.
 */
export function bySource(sessions: readonly Session[]): Record<DataSource, Session[]> {
  return {
    measured: sessions.filter((session) => session.dataSource === "measured"),
    synthetic: sessions.filter((session) => session.dataSource === "synthetic"),
  };
}

export interface ConditionComparison {
  readonly participantId: string;
  /** Median correct (or usable) response time per condition, or null when there is none. */
  readonly before: number | null;
  readonly after: number | null;
  readonly difference: number | null;
  readonly percent: number | null;
}

/**
 * Within-participant comparison of median response times between two conditions, for one kind
 * of test. Each participant is compared only with themselves. Participants missing either
 * condition are listed with nulls, not dropped.
 */
export function compareConditions(
  sessions: readonly Session[],
  kind: Session["kind"],
  conditionA: string,
  conditionB: string,
  knownPatternIds: readonly string[],
): ConditionComparison[] {
  const mine = sessions.filter((session) => session.kind === kind);
  const participants = [...new Set(mine.map((session) => session.participantId))].sort();
  const timeFor = (participantId: string, condition: string): number | null => {
    const times = mine
      .filter((session) => session.participantId === participantId && session.condition === condition)
      .flatMap((session) =>
        usableTrials(session, knownPatternIds).filter((trial) => kind === "reaction" || trial.correct === true),
      )
      .flatMap((trial) => (trial.responseTimeMs === null ? [] : [trial.responseTimeMs]));
    return median(times);
  };
  return participants.map((participantId) => {
    const before = timeFor(participantId, conditionA);
    const after = timeFor(participantId, conditionB);
    return {
      participantId,
      before,
      after,
      difference: before === null || after === null ? null : after - before,
      percent: percentChange(before, after),
    };
  });
}
