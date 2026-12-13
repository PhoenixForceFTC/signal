import { DEFAULT_SETTINGS, type Session, type Trial } from "./session";

/** Helpers for tests only. */

export function makeTrial(change: Partial<Trial> = {}): Trial {
  return {
    trialNumber: 1,
    practice: false,
    patternId: "acquired",
    foreperiodMs: null,
    response: "acquired",
    correct: true,
    responseTimeMs: 900,
    status: "ok",
    input: "keyboard",
    delivery: "accepted",
    ...change,
  };
}

export function makeSession(change: Partial<Session> = {}): Session {
  return {
    schema: "signal-lab-session",
    schemaVersion: 1,
    sessionId: "S20261213-test",
    kind: "recognition",
    dataSource: "measured",
    participantId: "P01",
    condition: "A",
    controllerModel: "Sony DualShock 4",
    output: "controller",
    seed: 1,
    startedAt: "2026-12-13T10:00:00.000Z",
    settings: { ...DEFAULT_SETTINGS, patternIds: ["acquired", "released", "ready"] },
    trials: [makeTrial()],
    feedback: "",
    ...change,
  };
}

/** Numbers trials 1, 2, 3 ... in order. */
export function numbered(trials: readonly Partial<Trial>[]): Trial[] {
  return trials.map((trial, index) => makeTrial({ ...trial, trialNumber: index + 1 }));
}
