import type { Pattern, Step } from "./pattern";

const pulse = (motor1: number, motor2: number, durationMs: number): Step => ({ motor1, motor2, durationMs });
const pause = (durationMs: number): Step => pulse(0, 0, durationMs);

const preset = (name: string, description: string, steps: Step[]): Pattern => ({
  version: 1,
  name,
  description,
  steps,
});

/** Starting points. None of these has been tuned on a physical controller yet. */
export const PRESETS: readonly Pattern[] = [
  preset("Confirm", "One short pulse. An action finished.", [pulse(1, 0, 200)]),
  preset("Target locked", "Two crisp pulses on both motors.", [
    pulse(1, 1, 120),
    pause(80),
    pulse(1, 1, 120),
  ]),
  preset("Piece acquired", "A light tap, then a firm pulse.", [pulse(0, 0.6, 100), pause(60), pulse(1, 0.5, 250)]),
  preset("Warning", "Three even pulses. Something needs attention.", [
    pulse(0.8, 0.8, 200),
    pause(150),
    pulse(0.8, 0.8, 200),
    pause(150),
    pulse(0.8, 0.8, 200),
  ]),
  preset("Endgame", "Builds in strength, then holds. Time is running out.", [
    pulse(0.3, 0.3, 250),
    pulse(0.6, 0.6, 250),
    pulse(1, 1, 600),
  ]),
  preset("Fault", "One long, heavy pulse. Stop and check the robot.", [pulse(1, 1, 900)]),
  preset("Left cue", "Two pulses on motor 1 only.", [pulse(1, 0, 150), pause(100), pulse(1, 0, 150)]),
  preset("Right cue", "Two pulses on motor 2 only.", [pulse(0, 1, 150), pause(100), pulse(0, 1, 150)]),
];

/** What "Add pulse" and "Add pause" insert. */
export const NEW_PULSE = pulse(1, 1, 200);
export const NEW_PAUSE = pause(100);
