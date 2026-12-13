import { describe, percentChange, type Stats } from "./analytics";
import { parseCsv, toCsv } from "./csv";
import { isAnonymousId, type DataSource } from "./session";

/**
 * The controlled driver experiment (docs/research/driver-experiment-protocol.md): each driver
 * runs the same task without SIGNAL (condition A) and with SIGNAL (condition B), in a
 * counterbalanced order. Researchers record one row per run in a CSV file; this module checks
 * the file and compares each driver with themselves.
 *
 * Primary outcome, fixed before testing: the MISS RATE, missed robot-state notifications divided
 * by notifications presented, pooled over a driver's test runs in each condition. Lower is better.
 */

export const DRIVER_COLUMNS = [
  "data_source",
  "participant_id",
  "order",
  "condition",
  "block",
  "run",
  "task_time_s",
  "notifications_presented",
  "missed_notifications",
  "incorrect_responses",
  "successful_scores",
  "mental_demand",
  "technical_failure",
  "preference",
  "notes",
] as const;

export type Condition = "A" | "B";
export type Order = "AB" | "BA";

export interface DriverRun {
  readonly row: number;
  readonly dataSource: DataSource;
  readonly participantId: string;
  readonly order: Order;
  readonly condition: Condition;
  readonly block: "practice" | "test";
  readonly run: number;
  readonly taskTimeS: number | null;
  readonly presented: number;
  readonly missed: number;
  readonly incorrect: number;
  readonly scores: number;
  /** NASA-TLX mental demand, 0 to 100. Null if not asked after this run. */
  readonly mentalDemand: number | null;
  readonly technicalFailure: boolean;
  readonly preference: Condition | "none" | null;
  readonly notes: string;
}

export interface ParsedRuns {
  readonly runs: readonly DriverRun[];
  /** One message per problem, with its CSV row number (the header is row 1). */
  readonly problems: readonly string[];
}

/** Reads and checks a driver study CSV. Rows with problems are reported and left out. */
export function parseDriverCsv(text: string): ParsedRuns {
  const rows = parseCsv(text);
  if (rows.length === 0) return { runs: [], problems: ["The file is empty."] };
  const header = (rows[0] ?? []).map((cell) => cell.trim());
  const missing = DRIVER_COLUMNS.filter((column) => !header.includes(column));
  if (missing.length > 0) return { runs: [], problems: [`Missing columns: ${missing.join(", ")}.`] };
  const at = (cells: string[], column: (typeof DRIVER_COLUMNS)[number]) => (cells[header.indexOf(column)] ?? "").trim();

  const runs: DriverRun[] = [];
  const problems: string[] = [];
  rows.slice(1).forEach((cells, index) => {
    const row = index + 2;
    const rowProblems: string[] = [];
    const bad = (message: string) => rowProblems.push(`Row ${row}: ${message}`);

    const dataSource = at(cells, "data_source");
    if (dataSource !== "measured" && dataSource !== "synthetic") bad('data_source must be "measured" or "synthetic".');
    const participantId = at(cells, "participant_id");
    if (!isAnonymousId(participantId)) bad("participant_id must be an anonymous code such as P07.");
    const order = at(cells, "order").toUpperCase();
    if (order !== "AB" && order !== "BA") bad("order must be AB or BA.");
    const condition = at(cells, "condition").toUpperCase();
    if (condition !== "A" && condition !== "B") bad("condition must be A or B.");
    const block = at(cells, "block").toLowerCase();
    if (block !== "practice" && block !== "test") bad("block must be practice or test.");
    const run = wholeNumber(at(cells, "run"));
    if (run === null || run < 1) bad("run must be a whole number from 1.");

    const technical = at(cells, "technical_failure").toLowerCase();
    if (technical !== "yes" && technical !== "no") bad("technical_failure must be yes or no.");
    const failed = technical === "yes";

    const taskText = at(cells, "task_time_s");
    const taskTimeS = taskText === "" ? null : Number(taskText);
    if (taskTimeS !== null && !(Number.isFinite(taskTimeS) && taskTimeS > 0)) bad("task_time_s must be a positive number.");
    if (taskTimeS === null && !failed) bad("task_time_s is missing. Leave it empty only for a technical failure.");

    const count = (column: (typeof DRIVER_COLUMNS)[number]) => {
      const value = wholeNumber(at(cells, column));
      if (value === null || value < 0) {
        if (!(failed && at(cells, column) === "")) bad(`${column} must be a whole number from 0.`);
        return 0;
      }
      return value;
    };
    const presented = count("notifications_presented");
    const missed = count("missed_notifications");
    const incorrect = count("incorrect_responses");
    const scores = count("successful_scores");
    if (missed > presented) bad("missed_notifications is larger than notifications_presented.");
    if (presented === 0 && block === "test" && !failed) bad("A test run must present at least one notification.");

    const demandText = at(cells, "mental_demand");
    const mentalDemand = demandText === "" ? null : Number(demandText);
    if (mentalDemand !== null && !(Number.isFinite(mentalDemand) && mentalDemand >= 0 && mentalDemand <= 100)) {
      bad("mental_demand must be a number from 0 to 100, or empty.");
    }

    const preferenceText = at(cells, "preference").toUpperCase();
    const preference = preferenceText === "" ? null : preferenceText === "NONE" ? "none" : preferenceText;
    if (preference !== null && preference !== "A" && preference !== "B" && preference !== "none") {
      bad("preference must be A, B, none, or empty.");
    }

    if (rowProblems.length > 0) {
      problems.push(...rowProblems);
      return;
    }
    runs.push({
      row,
      dataSource: dataSource as DataSource,
      participantId: participantId.toUpperCase(),
      order: order as Order,
      condition: condition as Condition,
      block: block as "practice" | "test",
      run: run ?? 1, // Never null here: a missing run is a problem above.
      taskTimeS,
      presented,
      missed,
      incorrect,
      scores,
      mentalDemand,
      technicalFailure: failed,
      preference: preference as Condition | "none" | null,
      notes: at(cells, "notes"),
    });
  });
  problems.push(...consistencyProblems(runs));
  return { runs, problems };
}

function consistencyProblems(runs: readonly DriverRun[]): string[] {
  const problems: string[] = [];
  if (new Set(runs.map((run) => run.dataSource)).size > 1) {
    problems.push("The file mixes measured and synthetic rows. Analyse them as separate files.");
  }
  for (const participantId of new Set(runs.map((run) => run.participantId))) {
    const mine = runs.filter((run) => run.participantId === participantId);
    if (new Set(mine.map((run) => run.order)).size > 1) problems.push(`${participantId}: order differs between rows.`);
    const preferences = new Set(mine.flatMap((run) => (run.preference === null ? [] : [run.preference])));
    if (preferences.size > 1) problems.push(`${participantId}: more than one preference is recorded.`);
    const keys = mine.map((run) => `${run.condition}/${run.block}/${run.run}`);
    if (new Set(keys).size < keys.length) problems.push(`${participantId}: the same condition, block and run appears twice.`);
  }
  return problems;
}

function wholeNumber(text: string): number | null {
  if (!/^\d+$/.test(text)) return null;
  return Number(text);
}

// ---------- Analysis ----------

export type Metric = "missRate" | "taskTimeS" | "incorrectPerRun" | "scoresPerRun" | "mentalDemand";

export const METRICS: readonly { readonly id: Metric; readonly label: string; readonly lowerIsBetter: boolean; readonly primary: boolean }[] = [
  { id: "missRate", label: "Miss rate (missed ÷ presented)", lowerIsBetter: true, primary: true },
  { id: "taskTimeS", label: "Task completion time (s)", lowerIsBetter: true, primary: false },
  { id: "incorrectPerRun", label: "Incorrect responses per run", lowerIsBetter: true, primary: false },
  { id: "scoresPerRun", label: "Successful scoring actions per run", lowerIsBetter: false, primary: false },
  { id: "mentalDemand", label: "Mental demand (NASA-TLX, 0–100)", lowerIsBetter: true, primary: false },
];

export type ConditionValues = Readonly<Record<Metric, number | null>> & { readonly runs: number };

export interface ParticipantResult {
  readonly participantId: string;
  readonly order: Order;
  readonly preference: Condition | "none" | null;
  readonly a: ConditionValues;
  readonly b: ConditionValues;
  /** B − A for each metric, null when either is missing. */
  readonly difference: Readonly<Record<Metric, number | null>>;
  readonly percent: Readonly<Record<Metric, number | null>>;
  readonly technicalFailures: number;
}

export interface MetricSummary {
  readonly metric: Metric;
  /** Participants with a value in both conditions. */
  readonly paired: number;
  readonly differences: Stats;
  readonly betterWithB: number;
  readonly betterWithA: number;
  readonly same: number;
  /** Mean B − A for each order group, to look for learning or fatigue effects. Exploratory. */
  readonly meanDifferenceByOrder: Readonly<Record<Order, number | null>>;
}

export interface DriverStudySummary {
  readonly dataSource: DataSource | null;
  readonly participants: readonly ParticipantResult[];
  readonly metrics: readonly MetricSummary[];
  readonly preferences: Readonly<Record<"A" | "B" | "none" | "not asked", number>>;
  readonly practiceRuns: number;
  readonly technicalFailures: number;
  readonly orderCounts: Readonly<Record<Order, number>>;
}

/** Only test runs without a technical failure are used for outcomes. Both kinds of exclusion are counted. */
export function analyzeDriverStudy(runs: readonly DriverRun[]): DriverStudySummary {
  const test = runs.filter((run) => run.block === "test");
  const participants = [...new Set(runs.map((run) => run.participantId))].sort().map((participantId): ParticipantResult => {
    const mine = runs.filter((run) => run.participantId === participantId);
    const usable = test.filter((run) => run.participantId === participantId && !run.technicalFailure);
    const a = conditionValues(usable.filter((run) => run.condition === "A"));
    const b = conditionValues(usable.filter((run) => run.condition === "B"));
    const difference = {} as Record<Metric, number | null>;
    const percent = {} as Record<Metric, number | null>;
    for (const { id } of METRICS) {
      const before = a[id];
      const after = b[id];
      difference[id] = before === null || after === null ? null : after - before;
      percent[id] = percentChange(a[id], b[id]);
    }
    return {
      participantId,
      order: (mine[0] as DriverRun).order, // Every listed participant has at least one run.
      preference: mine.find((run) => run.preference !== null)?.preference ?? null,
      a,
      b,
      difference,
      percent,
      technicalFailures: mine.filter((run) => run.technicalFailure).length,
    };
  });

  const metrics = METRICS.map(({ id, lowerIsBetter }): MetricSummary => {
    const pairs = participants.flatMap((participant) => {
      const difference = participant.difference[id];
      return difference === null ? [] : [{ order: participant.order, difference }];
    });
    const differences = pairs.map((pair) => pair.difference);
    const better = (difference: number) => (lowerIsBetter ? difference < 0 : difference > 0);
    const orderMean = (order: Order) => describe(pairs.filter((pair) => pair.order === order).map((pair) => pair.difference)).mean;
    return {
      metric: id,
      paired: pairs.length,
      differences: describe(differences),
      betterWithB: differences.filter((difference) => difference !== 0 && better(difference)).length,
      betterWithA: differences.filter((difference) => difference !== 0 && !better(difference)).length,
      same: differences.filter((difference) => difference === 0).length,
      meanDifferenceByOrder: { AB: orderMean("AB"), BA: orderMean("BA") },
    };
  });

  const preferences = { A: 0, B: 0, none: 0, "not asked": 0 };
  for (const participant of participants) preferences[participant.preference ?? "not asked"]++;

  return {
    dataSource: runs[0]?.dataSource ?? null,
    participants,
    metrics,
    preferences,
    practiceRuns: runs.filter((run) => run.block === "practice").length,
    technicalFailures: runs.filter((run) => run.technicalFailure).length,
    orderCounts: {
      AB: participants.filter((participant) => participant.order === "AB").length,
      BA: participants.filter((participant) => participant.order === "BA").length,
    },
  };
}

function conditionValues(runs: readonly DriverRun[]): ConditionValues {
  const presented = runs.reduce((sum, run) => sum + run.presented, 0);
  const times = runs.flatMap((run) => (run.taskTimeS === null ? [] : [run.taskTimeS]));
  const demand = runs.flatMap((run) => (run.mentalDemand === null ? [] : [run.mentalDemand]));
  const n = runs.length;
  return {
    runs: n,
    missRate: presented === 0 ? null : runs.reduce((sum, run) => sum + run.missed, 0) / presented,
    taskTimeS: describe(times).mean,
    incorrectPerRun: n === 0 ? null : runs.reduce((sum, run) => sum + run.incorrect, 0) / n,
    scoresPerRun: n === 0 ? null : runs.reduce((sum, run) => sum + run.scores, 0) / n,
    mentalDemand: describe(demand).mean,
  };
}

// ---------- Counterbalancing ----------

/**
 * The condition order for the n-th participant to enrol (1, 2, 3 ...): AB, BA, BA, AB, AB, BA ...
 * Alternating in pairs keeps the two orders balanced after every second participant and avoids
 * a simple pattern tied to enrolment order. Fixed in advance so it cannot be chosen by hand.
 */
export function orderFor(enrolment: number): Order {
  if (!Number.isInteger(enrolment) || enrolment < 1) throw new Error("Enrolment numbers start at 1.");
  const pair = Math.floor((enrolment - 1) / 2);
  const first = pair % 2 === 0 ? "AB" : "BA";
  const second = first === "AB" ? "BA" : "AB";
  return (enrolment - 1) % 2 === 0 ? first : second;
}

/** An empty CSV with the right columns and one example row, clearly marked as an example. */
export function driverTemplateCsv(): string {
  return toCsv(DRIVER_COLUMNS, [
    ["measured", "P01", "AB", "A", "practice", 1, 95.2, 6, 2, 0, 3, "", "no", "", "EXAMPLE ROW: delete before use"],
  ]);
}
