import { toCsv, type Cell } from "./csv";
import { DRIVER_COLUMNS, orderFor } from "./driverStudy";
import { planTrials } from "./plan";
import { randomInt, seededRandom, type Random } from "./random";
import { DEFAULT_SETTINGS, type Session, type TestKind, type Trial } from "./session";

/**
 * SYNTHETIC DATA, for trying SIGNAL Lab's analysis screens and exports. Never a result.
 *
 * Every session is marked dataSource "synthetic" and every participant code starts with "SYN".
 * Conditions A and B are drawn from the SAME distributions: the made-up data contains no effect
 * of SIGNAL, so a demonstration can never be mistaken for evidence that SIGNAL helps.
 */

/** Roughly normal noise (sum of uniforms), so made-up times look like times. */
function noise(random: Random): number {
  return random() + random() + random() + random() - 2;
}

function syntheticSession(kind: TestKind, participant: number, condition: string, patternIds: readonly string[], seed: number): Session {
  const random = seededRandom(seed ^ 0x5bd1e995);
  const settings = { ...DEFAULT_SETTINGS, patternIds };
  const trials: Trial[] = planTrials(kind, settings, seed).map((planned) => {
    const roll = random();
    const status = roll < 0.04 ? "timeout" : kind === "reaction" && roll < 0.07 ? "early" : "ok";
    const time = status === "ok" ? Math.max(150, Math.round(kind === "reaction" ? 420 + 90 * noise(random) : 1300 + 350 * noise(random))) : null;
    let response: string | null = null;
    if (status === "ok") {
      response = kind === "reaction" ? "pressed" : random() < 0.75 ? planned.patternId : (patternIds[randomInt(random, 0, patternIds.length - 1)] ?? planned.patternId);
    }
    return {
      trialNumber: planned.trialNumber,
      practice: planned.practice,
      patternId: planned.patternId,
      foreperiodMs: planned.foreperiodMs,
      response,
      correct: kind === "recognition" && response !== null ? response === planned.patternId : kind === "recognition" ? false : null,
      responseTimeMs: time,
      status,
      input: status === "ok" ? "keyboard" : "none",
      delivery: "accepted",
    };
  });
  return {
    schema: "signal-lab-session",
    schemaVersion: 1,
    sessionId: `SYNTHETIC-${kind}-${participant}-${condition}`,
    kind,
    dataSource: "synthetic",
    participantId: `SYN${String(participant).padStart(2, "0")}`,
    condition,
    controllerModel: "Other",
    output: "controller",
    seed,
    startedAt: "2000-01-01T00:00:00.000Z",
    settings,
    trials,
    feedback: "Synthetic data, not a real participant.",
  };
}

/** Synthetic recognition and reaction sessions for a few made-up participants in conditions A and B. */
export function syntheticSessions(patternIds: readonly string[], participants = 4, seed = 10100): Session[] {
  const sessions: Session[] = [];
  for (let p = 1; p <= participants; p++) {
    for (const condition of ["A", "B"]) {
      for (const kind of ["recognition", "reaction"] as const) {
        sessions.push(syntheticSession(kind, p, condition, patternIds, seed + p * 101 + (condition === "B" ? 7 : 0) + (kind === "reaction" ? 13 : 0)));
      }
    }
  }
  return sessions;
}

/** A synthetic driver study CSV with the same distribution in both conditions. */
export function syntheticDriverCsv(participants = 6, seed = 10100): string {
  const random = seededRandom(seed);
  const rows: Cell[][] = [];
  for (let p = 1; p <= participants; p++) {
    const id = `SYN${String(p).padStart(2, "0")}`;
    const order = orderFor(p);
    const preference = (["A", "B", "none"] as const)[randomInt(random, 0, 2)] ?? "none";
    let first = true;
    for (const condition of order.split("")) {
      rows.push(["synthetic", id, order, condition, "practice", 1, round(90 + 10 * noise(random)), 6, randomInt(random, 0, 3), randomInt(random, 0, 2), randomInt(random, 1, 5), "", "no", "", "synthetic"]);
      for (let run = 1; run <= 3; run++) {
        const demand = run === 3 ? round(50 + 15 * noise(random)) : "";
        rows.push(["synthetic", id, order, condition, "test", run, round(85 + 12 * noise(random)), 6, randomInt(random, 0, 3), randomInt(random, 0, 2), randomInt(random, 2, 6), demand, "no", !first && run === 3 ? preference : "", "synthetic"]);
      }
      first = false;
    }
  }
  return toCsv(DRIVER_COLUMNS, rows);
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
