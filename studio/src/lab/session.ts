/**
 * SIGNAL Lab session data: what one participant did in one test. No React, no browser APIs.
 *
 * Privacy by design: a participant is only an anonymous code such as "P07". No names, no
 * contact details, and no device identifiers: the controller is a model the researcher picks
 * from a list, never the browser's gamepad ID string.
 */

export type TestKind = "recognition" | "reaction";

/** "synthetic" data is made up for demonstrations and must never be reported as a result. */
export type DataSource = "measured" | "synthetic";

export type Output = "controller" | "vibration" | "sound";

/** How a trial ended. Only "ok" trials are used for response times. */
export type TrialStatus =
  | "ok" // Answered after the pattern was dispatched.
  | "early" // Reaction test: pressed before dispatch (anticipation).
  | "timeout" // No answer in time.
  | "aborted"; // The session was stopped during this trial.

export type InputMethod = "keyboard" | "pointer" | "gamepad" | "none";

/** What the browser reported for the dispatch. None of these confirms the participant felt it. */
export type Delivery = "accepted" | "rejected" | "requested" | "unknown";

export interface Trial {
  /** 1, 2, 3 ... in the order presented, practice trials included. */
  readonly trialNumber: number;
  readonly practice: boolean;
  /** Vocabulary id of the pattern presented. */
  readonly patternId: string;
  /** Reaction test: the random wait before dispatch. Null for recognition. */
  readonly foreperiodMs: number | null;
  /** Recognition: the pattern id chosen, or "unsure". Reaction: "pressed". Null if none. */
  readonly response: string | null;
  /** Recognition only: response equals patternId. Null otherwise. */
  readonly correct: boolean | null;
  /** Milliseconds from software dispatch to the response. Null if there was none. */
  readonly responseTimeMs: number | null;
  readonly status: TrialStatus;
  readonly input: InputMethod;
  readonly delivery: Delivery;
}

export interface Settings {
  readonly patternIds: readonly string[];
  /** Recognition: presentations of each pattern. Reaction: total test trials. */
  readonly repetitions: number;
  /** Practice trials before the test trials. Practice is never analysed. */
  readonly practiceTrials: number;
  /** Reaction test random wait range. */
  readonly foreperiodMinMs: number;
  readonly foreperiodMaxMs: number;
  /** No response after this long is a timeout. */
  readonly timeoutMs: number;
}

export interface Session {
  readonly schema: "signal-lab-session";
  readonly schemaVersion: 1;
  readonly sessionId: string;
  readonly kind: TestKind;
  readonly dataSource: DataSource;
  readonly participantId: string;
  /** A label for the experimental condition, such as "A", "B" or "pilot". */
  readonly condition: string;
  readonly controllerModel: string;
  readonly output: Output;
  readonly seed: number;
  /** ISO 8601 time the session started. */
  readonly startedAt: string;
  readonly settings: Settings;
  readonly trials: readonly Trial[];
  /** Optional comments from the participant. Must not contain personal information. */
  readonly feedback: string;
}

export const CONTROLLER_MODELS = [
  "Sony DualShock 4",
  "Sony DualSense",
  "Xbox controller",
  "Etpark / generic USB",
  "Phone or tablet (browser vibration)",
  "Other",
] as const;

export const LIMITS = {
  repetitions: { min: 1, max: 20 },
  practiceTrials: { min: 0, max: 20 },
  foreperiodMs: { min: 500, max: 10_000 },
  timeoutMs: { min: 500, max: 10_000 },
  conditionLength: 40,
  feedbackLength: 1000,
} as const;

export const DEFAULT_SETTINGS: Settings = {
  patternIds: [],
  repetitions: 4,
  practiceTrials: 3,
  foreperiodMinMs: 1500,
  foreperiodMaxMs: 4000,
  timeoutMs: 3000,
};

const PARTICIPANT_ID = /^[A-Za-z]{1,3}-?\d{1,4}$/;

/** True for an anonymous code such as "P07", "D-12" or "SYN3". Names and emails do not pass. */
export function isAnonymousId(id: string): boolean {
  return PARTICIPANT_ID.test(id);
}

/** The next free code in the "P01", "P02" ... series. */
export function nextParticipantId(used: readonly string[]): string {
  const taken = new Set(used.map((id) => id.toUpperCase()));
  for (let n = 1; ; n++) {
    const id = `P${String(n).padStart(2, "0")}`;
    if (!taken.has(id)) return id;
  }
}

/** Every problem with the settings, in plain words. Empty when they can be used. */
export function checkSettings(kind: TestKind, settings: Settings, knownPatternIds: readonly string[]): string[] {
  const problems: string[] = [];
  const known = new Set(knownPatternIds);
  if (settings.patternIds.length === 0) problems.push("Choose at least one pattern.");
  if (kind === "recognition" && settings.patternIds.length < 2) {
    problems.push("A recognition test needs at least two patterns to choose between.");
  }
  for (const id of settings.patternIds) if (!known.has(id)) problems.push(`Unknown pattern "${id}".`);
  const between = (value: number, { min, max }: { min: number; max: number }, label: string) => {
    if (!Number.isInteger(value) || value < min || value > max) problems.push(`${label} must be a whole number from ${min} to ${max}.`);
  };
  between(settings.repetitions, LIMITS.repetitions, kind === "recognition" ? "Repetitions" : "Trials");
  between(settings.practiceTrials, LIMITS.practiceTrials, "Practice trials");
  between(settings.timeoutMs, LIMITS.timeoutMs, "Timeout");
  if (kind === "reaction") {
    between(settings.foreperiodMinMs, LIMITS.foreperiodMs, "Shortest wait");
    between(settings.foreperiodMaxMs, LIMITS.foreperiodMs, "Longest wait");
    if (settings.foreperiodMinMs > settings.foreperiodMaxMs) problems.push("The shortest wait is longer than the longest.");
    else if (settings.foreperiodMaxMs - settings.foreperiodMinMs < 1000) {
      problems.push("Make the waits vary by at least 1000 ms, or the timing becomes predictable.");
    }
  }
  return problems;
}

/** Every problem with who and how, in plain words. */
export function checkIdentity(participantId: string, condition: string, controllerModel: string): string[] {
  const problems: string[] = [];
  if (!isAnonymousId(participantId)) problems.push("Use an anonymous participant code such as P07, never a name.");
  if (condition.trim() === "") problems.push("Name the condition, such as A, B or pilot.");
  if (condition.length > LIMITS.conditionLength) problems.push(`Keep the condition under ${LIMITS.conditionLength} characters.`);
  if (!(CONTROLLER_MODELS as readonly string[]).includes(controllerModel)) problems.push("Choose the controller model.");
  return problems;
}

export function newSessionId(seed: number, startedAt: Date): string {
  const day = startedAt.toISOString().slice(0, 10).replaceAll("-", "");
  return `S${day}-${(seed >>> 0).toString(36).padStart(7, "0")}`;
}

// ---------- Reading saved or imported sessions ----------

export type SessionResult = { readonly ok: true; readonly session: Session } | { readonly ok: false; readonly error: string };

const KINDS: readonly TestKind[] = ["recognition", "reaction"];
const SOURCES: readonly DataSource[] = ["measured", "synthetic"];
const OUTPUTS: readonly Output[] = ["controller", "vibration", "sound"];
const STATUSES: readonly TrialStatus[] = ["ok", "early", "timeout", "aborted"];
const INPUTS: readonly InputMethod[] = ["keyboard", "pointer", "gamepad", "none"];
const DELIVERIES: readonly Delivery[] = ["accepted", "rejected", "requested", "unknown"];

/**
 * Checks that unknown data has the shape of a session. Only the structure is checked here;
 * findTrialProblems() in analytics reports suspicious values inside a well-formed session.
 */
export function parseSession(input: unknown): SessionResult {
  const fail = (error: string): SessionResult => ({ ok: false, error });
  if (!isRecord(input)) return fail("Not a SIGNAL Lab session.");
  if (input.schema !== "signal-lab-session") return fail("Not a SIGNAL Lab session.");
  if (input.schemaVersion !== 1) return fail(`Unsupported session version ${JSON.stringify(input.schemaVersion)}.`);
  const text = (key: string) => typeof input[key] === "string";
  for (const key of ["sessionId", "participantId", "condition", "controllerModel", "startedAt", "feedback"]) {
    if (!text(key)) return fail(`Field "${key}" must be text.`);
  }
  if (!oneOf(input.kind, KINDS)) return fail(`Unknown test kind ${JSON.stringify(input.kind)}.`);
  if (!oneOf(input.dataSource, SOURCES)) return fail('dataSource must be "measured" or "synthetic".');
  if (!oneOf(input.output, OUTPUTS)) return fail(`Unknown output ${JSON.stringify(input.output)}.`);
  if (!isAnonymousId(input.participantId as string)) return fail("The participant code is not an anonymous code.");
  if (typeof input.seed !== "number" || !Number.isInteger(input.seed)) return fail("seed must be a whole number.");
  const settings = input.settings;
  if (
    !isRecord(settings) ||
    !Array.isArray(settings.patternIds) ||
    !settings.patternIds.every((id) => typeof id === "string") ||
    !["repetitions", "practiceTrials", "foreperiodMinMs", "foreperiodMaxMs", "timeoutMs"].every((key) => typeof settings[key] === "number")
  ) {
    return fail("settings are incomplete.");
  }
  if (!Array.isArray(input.trials)) return fail("trials must be a list.");
  for (const [index, trial] of input.trials.entries()) {
    const problem = trialShapeProblem(trial);
    if (problem) return fail(`Trial ${index + 1}: ${problem}`);
  }
  return { ok: true, session: input as unknown as Session };
}

function trialShapeProblem(trial: unknown): string | null {
  if (!isRecord(trial)) return "not an object.";
  if (typeof trial.trialNumber !== "number") return "trialNumber must be a number.";
  if (typeof trial.practice !== "boolean") return "practice must be true or false.";
  if (typeof trial.patternId !== "string") return "patternId must be text.";
  if (!nullOr(trial.foreperiodMs, "number")) return "foreperiodMs must be a number or null.";
  if (!nullOr(trial.response, "string")) return "response must be text or null.";
  if (!nullOr(trial.correct, "boolean")) return "correct must be true, false or null.";
  if (!nullOr(trial.responseTimeMs, "number")) return "responseTimeMs must be a number or null.";
  if (!oneOf(trial.status, STATUSES)) return `unknown status ${JSON.stringify(trial.status)}.`;
  if (!oneOf(trial.input, INPUTS)) return `unknown input ${JSON.stringify(trial.input)}.`;
  if (!oneOf(trial.delivery, DELIVERIES)) return `unknown delivery ${JSON.stringify(trial.delivery)}.`;
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

function nullOr(value: unknown, type: "number" | "string" | "boolean"): boolean {
  return value === null || typeof value === type;
}
