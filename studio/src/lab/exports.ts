import { toCsv, type Cell } from "./csv";
import { parseSession, type Session } from "./session";

/** Every trial of every session, one row each, with the session's fields repeated. */
export const TRIAL_COLUMNS = [
  "data_source",
  "session_id",
  "kind",
  "participant_id",
  "condition",
  "controller_model",
  "output",
  "seed",
  "started_at",
  "trial_number",
  "practice",
  "pattern_id",
  "foreperiod_ms",
  "response",
  "correct",
  "response_time_ms",
  "status",
  "input",
  "delivery",
] as const;

export function sessionsToCsv(sessions: readonly Session[]): string {
  const rows: Cell[][] = sessions.flatMap((session) =>
    session.trials.map((trial) => [
      session.dataSource,
      session.sessionId,
      session.kind,
      session.participantId,
      session.condition,
      session.controllerModel,
      session.output,
      session.seed,
      session.startedAt,
      trial.trialNumber,
      trial.practice,
      trial.patternId,
      trial.foreperiodMs,
      trial.response,
      trial.correct,
      trial.responseTimeMs === null ? null : Math.round(trial.responseTimeMs * 10) / 10,
      trial.status,
      trial.input,
      trial.delivery,
    ]),
  );
  return toCsv(TRIAL_COLUMNS, rows);
}

/** A JSON file of whole sessions, settings and participant feedback included. */
export function sessionsToJson(sessions: readonly Session[]): string {
  return JSON.stringify({ format: "signal-lab-sessions", sessions }, null, 2) + "\n";
}

export interface ImportResult {
  readonly sessions: readonly Session[];
  readonly problems: readonly string[];
}

/** Reads a file written by sessionsToJson, or a single session. Bad sessions are reported, good ones kept. */
export function sessionsFromJson(text: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { sessions: [], problems: ["This file is not valid JSON."] };
  }
  const list =
    typeof data === "object" && data !== null && "sessions" in data && Array.isArray((data as { sessions: unknown }).sessions)
      ? (data as { sessions: unknown[] }).sessions
      : [data];
  const sessions: Session[] = [];
  const problems: string[] = [];
  list.forEach((item, index) => {
    const result = parseSession(item);
    if (result.ok) sessions.push(result.session);
    else problems.push(`Session ${index + 1}: ${result.error}`);
  });
  return { sessions, problems };
}
