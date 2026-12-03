import type { Pattern, Step } from "./pattern";

const pulse = (motor1: number, motor2: number, durationMs: number): Step => ({ motor1, motor2, durationMs });
const both = (power: number, durationMs: number): Step => pulse(power, power, durationMs);
const pause = (durationMs: number): Step => pulse(0, 0, durationMs);

export interface PresetGroup {
  readonly title: string;
  readonly patterns: readonly Pattern[];
}

const preset = (name: string, description: string, steps: Step[]): Pattern => ({
  version: 1,
  name,
  description,
  steps,
});

/**
 * Starting points. Each one differs in rhythm, length or shape, not only in strength,
 * because a driver feels "how many and how long" far more reliably than "how strong".
 * None has been tuned on a physical controller yet.
 */
export const PRESET_GROUPS: readonly PresetGroup[] = [
  {
    title: "Taps",
    patterns: [
      preset("Short tap", "One quick tap.", [both(1, 80)]),
      preset("Double tap", "Two quick taps.", [both(1, 80), pause(90), both(1, 80)]),
      preset("Triple tap", "Three quick taps.", [both(1, 80), pause(90), both(1, 80), pause(90), both(1, 80)]),
    ],
  },
  {
    title: "Status",
    patterns: [
      preset("Action completed", "A light tap, then a firm one. Rises, like a nod.", [
        both(0.5, 100),
        pause(70),
        both(1, 220),
      ]),
      preset("Action failed", "A long hit, then two fading taps. Falls, like a shrug.", [
        both(1, 300),
        pause(100),
        both(0.6, 120),
        pause(100),
        both(0.3, 120),
      ]),
      preset("Attention required", "Three slow, even pulses. Look at the robot.", [
        both(0.7, 300),
        pause(250),
        both(0.7, 300),
        pause(250),
        both(0.7, 300),
      ]),
    ],
  },
  {
    title: "Mechanisms",
    patterns: [
      preset("Object acquired", "Swells without a gap and ends firm, like a grip closing.", [
        both(0.3, 70),
        both(0.6, 70),
        both(1, 180),
      ]),
      preset("Object released", "Starts firm and fades without a gap, like a grip opening.", [
        both(1, 120),
        both(0.6, 90),
        both(0.3, 90),
      ]),
      preset("Shooter ready", "A light hum on motor 2, then one hard hit on both.", [
        pulse(0, 0.4, 350),
        pause(60),
        both(1, 140),
      ]),
      preset("Mechanism jammed", "Rapid left-right stutter, then a long buzz. Something is stuck.", [
        pulse(1, 0, 60),
        pulse(0, 1, 60),
        pulse(1, 0, 60),
        pulse(0, 1, 60),
        pause(80),
        both(1, 500),
      ]),
    ],
  },
  {
    title: "Rhythms",
    patterns: [
      preset("Heartbeat", "Two lub-dub beats.", [
        both(0.9, 80),
        pause(70),
        both(0.5, 80),
        pause(450),
        both(0.9, 80),
        pause(70),
        both(0.5, 80),
      ]),
      preset("Endgame", "Builds in three steps, then holds. Time is running out.", [
        both(0.3, 250),
        both(0.6, 250),
        both(1, 600),
      ]),
    ],
  },
];

export const PRESETS: readonly Pattern[] = PRESET_GROUPS.flatMap((group) => group.patterns);

/** What "New" starts from. */
export const BLANK: Pattern = preset("Untitled pattern", "", [both(1, 200)]);

/** What "Add pulse" and "Add pause" insert. */
export const NEW_PULSE = both(1, 150);
export const NEW_PAUSE = pause(100);
