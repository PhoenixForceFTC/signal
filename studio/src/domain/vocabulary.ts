import type { Pattern, Step } from "./pattern";
import type { PresetGroup } from "./presets";

/**
 * The SIGNAL tactile vocabulary: six FTC robot states, each a different rhythm of short taps
 * ("dots") and long pulses ("dashes"). The same patterns as /spec/v1/vocabulary and Core's
 * Vocabulary class; tests check all three agree. Meanings, triggers and likely confusions are in
 * docs/research/tactile-vocabulary.md. None has been validated with drivers yet.
 */

export type Priority = "LOW" | "NORMAL" | "HIGH" | "CRITICAL";

export interface VocabularyEntry {
  /** Stable identifier used in research data. Never reuse one for a different pattern. */
  readonly id: string;
  /** What the driver should understand, in a few words. Shown as a response choice in SIGNAL Lab. */
  readonly meaning: string;
  readonly pattern: Pattern;
  /** Recommended SIGNAL Core priority. */
  readonly priority: Priority;
  /** Recommended cooldown in milliseconds. */
  readonly cooldownMs: number;
}

const step = (motor1: number, motor2: number, durationMs: number): Step => ({ motor1, motor2, durationMs });
const on = (durationMs: number): Step => step(1, 1, durationMs);
const off = (durationMs: number): Step => step(0, 0, durationMs);
const pattern = (name: string, description: string, steps: Step[]): Pattern => ({ version: 1, name, description, steps });

export const VOCABULARY: readonly VocabularyEntry[] = [
  {
    id: "acquired",
    meaning: "Artifact acquired",
    pattern: pattern("Acquired", "Dot dot: two short taps. An artifact is now held.", [on(80), off(100), on(80)]),
    priority: "NORMAL",
    cooldownMs: 500,
  },
  {
    id: "released",
    meaning: "Artifact released",
    pattern: pattern("Released", "Dash: one long pulse. An artifact left without a shot.", [on(300)]),
    priority: "NORMAL",
    cooldownMs: 500,
  },
  {
    id: "ready",
    meaning: "Shooter ready",
    pattern: pattern("Ready to shoot", "Dot dash: a short tap, then a long pulse. The shooter is ready.", [
      on(80),
      off(100),
      on(350),
    ]),
    priority: "NORMAL",
    cooldownMs: 1000,
  },
  {
    id: "shot",
    meaning: "Shot completed",
    pattern: pattern("Shot fired", "Dot: one short tap. A shot was completed.", [on(80)]),
    priority: "LOW",
    cooldownMs: 0,
  },
  {
    id: "jammed",
    meaning: "Intake jammed",
    pattern: pattern("Intake jammed", "Fast left-right stutter, then a long buzz. The intake is stuck.", [
      step(1, 0, 50),
      step(0, 1, 50),
      step(1, 0, 50),
      step(0, 1, 50),
      step(1, 0, 50),
      step(0, 1, 50),
      on(400),
    ]),
    priority: "HIGH",
    cooldownMs: 3000,
  },
  {
    id: "fault",
    meaning: "Mechanism fault",
    pattern: pattern("Mechanism fault", "Dash dash dash: three long pulses. Check the robot.", [
      on(300),
      off(200),
      on(300),
      off(200),
      on(300),
    ]),
    priority: "CRITICAL",
    cooldownMs: 5000,
  },
];

/** The vocabulary as a group in Studio's pattern picker. */
export const VOCABULARY_GROUP: PresetGroup = {
  title: "FTC vocabulary",
  patterns: VOCABULARY.map((entry) => entry.pattern),
};

export function vocabularyEntry(id: string): VocabularyEntry | undefined {
  return VOCABULARY.find((entry) => entry.id === id);
}
