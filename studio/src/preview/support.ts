import type { Evidence } from "../components/Brand";

/**
 * What SIGNAL runs on, and how far each part has been checked. One list, shown in Studio's
 * Hardware support dialog and written out in docs/hardware.md; update both together.
 * Never mark anything "physical" until it has actually been felt on real hardware.
 */

export interface SupportRow {
  readonly name: string;
  readonly works: string;
  readonly limits: string;
  readonly evidence: Evidence;
  readonly evidenceNote: string;
}

/** Previewing in Studio, by output. */
export const PREVIEW_SUPPORT: readonly SupportRow[] = [
  {
    name: "Controller",
    works: "Chromium browsers (Chrome, Edge) with a rumble gamepad connected",
    limits: "Not the Driver Station path; motors differ between models",
    evidence: "simulated",
    evidenceNote: "Played on a fake controller in the page",
  },
  {
    name: "Phone vibration",
    works: "Android browsers. Not Safari, any iPhone browser or Firefox",
    limits: "One motor, on or off: strength is lost",
    evidence: "software",
    evidenceNote: "Calls accepted by desktop Chrome, which has no motor",
  },
  {
    name: "Sound",
    works: "Any modern browser",
    limits: "Heard, not felt. For rehearsing timing only",
    evidence: "software",
    evidenceNote: "Played through Web Audio, not listened to",
  },
  {
    name: "Screen only",
    works: "Any modern browser",
    limits: "Seen, not felt",
    evidence: "software",
    evidenceNote: "Checked in desktop and phone layouts",
  },
];

/** On the robot, through the FTC SDK. */
export const ROBOT_SUPPORT: readonly SupportRow[] = [
  {
    name: "Exported Java (FTC SDK)",
    works: "FTC SDK 7 or newer, with runRumbleEffect",
    limits: "One effect at a time per gamepad",
    evidence: "software",
    evidenceNote: "Compiled against RobotCore 12.0.0; not yet run on a robot",
  },
  {
    name: "SIGNAL Core",
    works: "Copied into TeamCode; FTC SDK 7 or newer",
    limits: "Developer preview",
    evidence: "software",
    evidenceNote: "Unit-tested with a fake clock and gamepads; not yet run on a Control Hub",
  },
  {
    name: "Gamepads with rumble",
    works: "Sony DualShock 4, Sony DualSense, Xbox controllers",
    limits: "The Logitech F310 has no rumble motors",
    evidence: "not-tested",
    evidenceNote: "No pattern has been felt on a physical controller yet",
  },
];
