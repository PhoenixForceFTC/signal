import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { toCsv, type Cell } from "./csv";
import { analyzeDriverStudy, DRIVER_COLUMNS, driverTemplateCsv, orderFor, parseDriverCsv } from "./driverStudy";
import { syntheticDriverCsv } from "./synthetic";

/** One CSV row: participant, order, condition, block, run, time, presented, missed, incorrect, scores, demand, failure, preference. */
const row = (...cells: Cell[]): Cell[] => ["measured", ...cells, ""];
const csv = (...rows: Cell[][]) => toCsv(DRIVER_COLUMNS, rows);

const study = csv(
  row("P01", "AB", "A", "practice", 1, 100, 6, 3, 0, 2, "", "no", ""),
  row("P01", "AB", "A", "test", 1, 90, 6, 2, 1, 3, "", "no", ""),
  row("P01", "AB", "A", "test", 2, 80, 6, 1, 0, 4, 60, "no", ""),
  row("P01", "AB", "B", "test", 1, 85, 6, 0, 0, 4, "", "no", ""),
  row("P01", "AB", "B", "test", 2, 75, 6, 1, 1, 4, 40, "no", "B"),
  row("P01", "AB", "B", "test", 3, "", "", "", "", "", "", "yes", ""),
  row("P02", "BA", "B", "test", 1, 100, 5, 1, 0, 2, 50, "no", ""),
  row("P02", "BA", "A", "test", 1, 90, 5, 1, 0, 3, 50, "no", "none"),
);

it("reads a valid file, technical failures included", () => {
  const { runs, problems } = parseDriverCsv(study);
  expect(problems).toEqual([]);
  expect(runs).toHaveLength(8);
  expect(runs[5]).toMatchObject({ technicalFailure: true, taskTimeS: null, presented: 0 });
});

it("explains each bad row and leaves it out", () => {
  const bad = csv(
    row("Jane", "AB", "A", "test", 1, 90, 6, 2, 0, 3, "", "no", ""),
    row("P01", "AC", "C", "final", 0, -1, 6, 7, 0, 3, 120, "maybe", "yes"),
    row("P02", "AB", "A", "test", 1, "", 0, 0, 0, 0, "", "no", ""),
  );
  const { runs, problems } = parseDriverCsv(bad);
  expect(runs).toEqual([]);
  expect(problems).toEqual([
    "Row 2: participant_id must be an anonymous code such as P07.",
    "Row 3: order must be AB or BA.",
    "Row 3: condition must be A or B.",
    "Row 3: block must be practice or test.",
    "Row 3: run must be a whole number from 1.",
    "Row 3: technical_failure must be yes or no.",
    "Row 3: task_time_s must be a positive number.",
    "Row 3: missed_notifications is larger than notifications_presented.",
    "Row 3: mental_demand must be a number from 0 to 100, or empty.",
    "Row 3: preference must be A, B, none, or empty.",
    "Row 4: task_time_s is missing. Leave it empty only for a technical failure.",
    "Row 4: A test run must present at least one notification.",
  ]);
});

it("refuses missing columns and flags inconsistent participants", () => {
  expect(parseDriverCsv("participant_id,condition\nP01,A\n").problems[0]).toMatch(/^Missing columns: data_source, order/);
  const inconsistent = csv(
    row("P01", "AB", "A", "test", 1, 90, 6, 2, 0, 3, "", "no", "A"),
    row("P01", "BA", "A", "test", 1, 90, 6, 2, 0, 3, "", "no", "B"),
    ["synthetic", "P02", "AB", "A", "test", 1, 90, 6, 2, 0, 3, "", "no", "", ""],
  );
  expect(parseDriverCsv(inconsistent).problems).toEqual([
    "The file mixes measured and synthetic rows. Analyse them as separate files.",
    "P01: order differs between rows.",
    "P01: more than one preference is recorded.",
    "P01: the same condition, block and run appears twice.",
  ]);
});

it("compares each driver with themselves on the primary outcome and the others", () => {
  const summary = analyzeDriverStudy(parseDriverCsv(study).runs);
  const [p1, p2] = summary.participants;
  // P01, A: 3 missed of 12 presented. B: 1 of 12 (the failed run is left out).
  expect(p1?.a.missRate).toBe(0.25);
  expect(p1?.b.missRate).toBeCloseTo(1 / 12);
  expect(p1?.b.runs).toBe(2);
  expect(p1?.difference.missRate).toBeCloseTo(1 / 12 - 0.25);
  expect(p1?.percent.missRate).toBeCloseTo(-66.67, 1);
  expect(p1?.a.taskTimeS).toBe(85);
  expect(p1?.a.mentalDemand).toBe(60);
  expect(p1?.technicalFailures).toBe(1);
  expect(p2?.difference.missRate).toBe(0);

  const miss = summary.metrics.find((metric) => metric.metric === "missRate");
  expect(miss?.paired).toBe(2);
  expect(miss?.betterWithB).toBe(1);
  expect(miss?.same).toBe(1);
  expect(miss?.betterWithA).toBe(0);
  expect(miss?.meanDifferenceByOrder.BA).toBe(0);

  const scores = summary.metrics.find((metric) => metric.metric === "scoresPerRun");
  expect(scores?.betterWithB).toBe(1); // P01 scored more with B: higher is better here.
  expect(scores?.betterWithA).toBe(1);

  expect(summary.preferences).toEqual({ A: 0, B: 1, none: 1, "not asked": 0 });
  expect(summary.practiceRuns).toBe(1);
  expect(summary.technicalFailures).toBe(1);
  expect(summary.orderCounts).toEqual({ AB: 1, BA: 1 });
  expect(summary.dataSource).toBe("measured");
});

it("counterbalances orders in fixed pairs", () => {
  expect([1, 2, 3, 4, 5, 6, 7, 8].map(orderFor)).toEqual(["AB", "BA", "BA", "AB", "AB", "BA", "BA", "AB"]);
  expect(() => orderFor(0)).toThrow();
});

it("the template and the synthetic file are valid, and the synthetic file says so", () => {
  expect(parseDriverCsv(driverTemplateCsv()).problems).toEqual([]);
  const synthetic = parseDriverCsv(syntheticDriverCsv());
  expect(synthetic.problems).toEqual([]);
  expect(synthetic.runs.every((run) => run.dataSource === "synthetic" && run.participantId.startsWith("SYN"))).toBe(true);
  const summary = analyzeDriverStudy(synthetic.runs);
  expect(summary.orderCounts).toEqual({ AB: 3, BA: 3 });
  expect(summary.participants.every((participant) => participant.preference !== null)).toBe(true);
});

it("the template in docs matches the one Lab offers", () => {
  const file = readFileSync(new URL("../../../docs/research/data/driver-study-template.csv", import.meta.url), "utf8");
  expect(file).toBe(driverTemplateCsv());
});
