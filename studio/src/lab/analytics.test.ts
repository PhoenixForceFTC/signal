import { describe as group, expect, it } from "vitest";
import {
  bySource,
  compareConditions,
  confusionMatrix,
  describe,
  findTrialProblems,
  histogram,
  percentChange,
  summarizeReaction,
  summarizeRecognition,
} from "./analytics";
import { makeSession, makeTrial, numbered } from "./testing";

const known = ["acquired", "released", "ready"];

group("describe", () => {
  it("computes mean, median, sample SD, min and max", () => {
    const stats = describe([2, 4, 4, 4, 5, 5, 7, 9]);
    expect(stats.n).toBe(8);
    expect(stats.mean).toBe(5);
    expect(stats.median).toBe(4.5);
    expect(stats.sd).toBeCloseTo(2.138, 3);
    expect(stats.min).toBe(2);
    expect(stats.max).toBe(9);
  });

  it("handles odd counts, one value and none", () => {
    expect(describe([3, 1, 2]).median).toBe(2);
    expect(describe([5])).toEqual({ n: 1, mean: 5, median: 5, sd: null, min: 5, max: 5 });
    expect(describe([])).toEqual({ n: 0, mean: null, median: null, sd: null, min: null, max: null });
  });
});

it("percent change is relative to the first value and undefined from zero", () => {
  expect(percentChange(200, 150)).toBe(-25);
  expect(percentChange(0.2, 0.3)).toBeCloseTo(50);
  expect(percentChange(0, 5)).toBeNull();
  expect(percentChange(null, 5)).toBeNull();
});

it("histogram bins values by equal widths", () => {
  expect(histogram([120, 180, 250, 260, 410], 100)).toEqual([
    { from: 100, to: 200, count: 2 },
    { from: 200, to: 300, count: 2 },
    { from: 300, to: 400, count: 0 },
    { from: 400, to: 500, count: 1 },
  ]);
  expect(histogram([], 100)).toEqual([]);
});

group("findTrialProblems", () => {
  it("finds nothing wrong with clean data", () => {
    expect(findTrialProblems(makeSession(), known)).toEqual([]);
  });

  it("reports every kind of suspicious trial, without changing it", () => {
    const session = makeSession({
      trials: [
        ...numbered([
          { responseTimeMs: 40 },
          { response: null },
          { patternId: "mystery", response: "mystery", correct: true },
          { response: "released", correct: true },
          { responseTimeMs: 9000 },
          { delivery: "rejected" },
          { responseTimeMs: -5 },
        ]),
        makeTrial({ trialNumber: 7 }),
      ],
    });
    expect(findTrialProblems(session, known)).toEqual([
      { trial: 1, message: "Faster than 100 ms: probably an anticipation." },
      { trial: 2, message: "Marked ok but has no response." },
      { trial: 3, message: 'Unknown pattern "mystery".' },
      { trial: 3, message: 'Unknown response "mystery".' },
      { trial: 4, message: "The correct flag does not match the response." },
      { trial: 5, message: "Slower than the timeout, but marked ok." },
      { trial: 6, message: "The browser rejected the dispatch: the participant may have felt nothing." },
      { trial: 7, message: "The response time is negative." },
      { trial: 7, message: "The trial number appears more than once." },
      { trial: 7, message: "Trials are out of order." },
    ]);
  });

  it("reports an empty session and a reaction trial without a wait", () => {
    expect(findTrialProblems(makeSession({ trials: [] }), known)).toEqual([{ trial: null, message: "The session has no trials." }]);
    const reaction = makeSession({ kind: "reaction", trials: numbered([{ response: "pressed", correct: null }]) });
    expect(findTrialProblems(reaction, known)).toEqual([{ trial: 1, message: "A reaction trial without a foreperiod." }]);
  });
});

group("recognition", () => {
  const session = makeSession({
    trials: numbered([
      { practice: true, patternId: "ready", response: "acquired", correct: false },
      { patternId: "acquired", response: "acquired", correct: true, responseTimeMs: 800 },
      { patternId: "acquired", response: "released", correct: false, responseTimeMs: 1500 },
      { patternId: "released", response: "released", correct: true, responseTimeMs: 1000 },
      { patternId: "ready", response: "unsure", correct: false, responseTimeMs: 2000 },
      { patternId: "ready", response: null, correct: false, responseTimeMs: null, status: "timeout", input: "none" },
      { patternId: "released", response: null, correct: null, responseTimeMs: null, status: "aborted", input: "none" },
    ]),
  });

  it("counts timeouts as wrong and leaves out practice and aborted trials", () => {
    const summary = summarizeRecognition(session, known);
    expect(summary.trials).toBe(5);
    expect(summary.correct).toBe(2);
    expect(summary.accuracy).toBe(0.4);
    expect(summary.excluded).toBe(1);
    expect(summary.correctTimes.mean).toBe(900);
    expect(summary.perPattern).toEqual([
      { patternId: "acquired", trials: 2, correct: 1, accuracy: 0.5 },
      { patternId: "released", trials: 1, correct: 1, accuracy: 1 },
      { patternId: "ready", trials: 2, correct: 0, accuracy: 0 },
    ]);
  });

  it("builds a confusion matrix of presented against answered", () => {
    const matrix = summarizeRecognition(session, known).matrix;
    expect(matrix.responses).toEqual(["acquired", "released", "ready", "unsure", "none"]);
    expect(matrix.counts).toEqual([
      [1, 1, 0, 0, 0],
      [0, 1, 0, 0, 0],
      [0, 0, 0, 1, 1],
    ]);
  });

  it("ignores rows it cannot place", () => {
    const matrix = confusionMatrix(numbered([{ patternId: "mystery" }]), known);
    expect(matrix.counts.flat().every((count) => count === 0)).toBe(true);
  });
});

group("reaction", () => {
  it("uses only clean test trials for timing, and counts early presses and misses", () => {
    const session = makeSession({
      kind: "reaction",
      trials: numbered([
        { practice: true, foreperiodMs: 2000, response: "pressed", correct: null, responseTimeMs: 300 },
        { foreperiodMs: 2000, response: "pressed", correct: null, responseTimeMs: 350 },
        { foreperiodMs: 3000, response: "pressed", correct: null, responseTimeMs: 450 },
        { foreperiodMs: 1600, response: "pressed", correct: null, responseTimeMs: null, status: "early" },
        { foreperiodMs: 2500, response: null, correct: null, responseTimeMs: null, status: "timeout", input: "none" },
        { foreperiodMs: 2500, response: "pressed", correct: null, responseTimeMs: 60 },
      ]),
    });
    const summary = summarizeReaction(session, known);
    expect(summary.times.n).toBe(2);
    expect(summary.times.median).toBe(400);
    expect(summary.early).toBe(1);
    expect(summary.timeouts).toBe(1);
    expect(summary.excluded).toBe(3);
    expect(summary.distribution).toEqual([
      { from: 300, to: 400, count: 1 },
      { from: 400, to: 500, count: 1 },
    ]);
  });
});

group("across sessions", () => {
  it("never mixes measured and synthetic data", () => {
    const split = bySource([makeSession(), makeSession({ dataSource: "synthetic", sessionId: "x" })]);
    expect(split.measured).toHaveLength(1);
    expect(split.synthetic).toHaveLength(1);
  });

  it("compares each participant only with themselves, and keeps those missing a condition", () => {
    const sessions = [
      makeSession({ participantId: "P01", condition: "A", trials: numbered([{ responseTimeMs: 1000 }, { responseTimeMs: 1200 }]) }),
      makeSession({ participantId: "P01", condition: "B", trials: numbered([{ responseTimeMs: 800 }, { responseTimeMs: 1000 }, { responseTimeMs: 3000, response: "released", correct: false }]) }),
      makeSession({ participantId: "P02", condition: "A", trials: numbered([{ responseTimeMs: 700 }]) }),
    ];
    expect(compareConditions(sessions, "recognition", "A", "B", known)).toEqual([
      { participantId: "P01", before: 1100, after: 900, difference: -200, percent: (-200 / 1100) * 100 },
      { participantId: "P02", before: 700, after: null, difference: null, percent: null },
    ]);
  });
});
