import type { Capabilities, Capability, OutputChoice, OutputId, Target } from "./types";

/**
 * Capability detection as plain functions over a snapshot of what the browser reports.
 * browser.ts takes the snapshot; tests build snapshots by hand.
 */

export interface GamepadInfo {
  readonly index: number;
  /** As the browser reports it, vendor codes included. */
  readonly id: string;
  /** The browser offers dual-rumble on this controller. */
  readonly rumble: boolean;
}

export interface PlatformSnapshot {
  /** GamepadHapticActuator.playEffect exists. */
  readonly rumbleApi: boolean;
  readonly gamepads: readonly GamepadInfo[];
  /** navigator.vibrate exists. It does on desktop Chrome too, where there is no motor. */
  readonly vibrationApi: boolean;
  /** The main pointer is a finger, as on phones and tablets. A hint, not proof of a motor. */
  readonly touchPrimary: boolean;
  /** Web Audio exists. */
  readonly audioApi: boolean;
}

/** Fixed facts about each output, shown beside the selector. */
export const OUTPUT_INFO: Readonly<Record<OutputId, { label: string; limits: string }>> = {
  controller: {
    label: "Controller",
    limits:
      "Timing, strength and both motors. Browser rumble, not the Driver Station, and motors differ between controller models.",
  },
  vibration: {
    label: "Phone vibration",
    limits: "Timing only. Any strength above 0% vibrates fully, and the two motors become one.",
  },
  sound: {
    label: "Sound",
    limits: "Heard, not felt. The low tone is motor 1, the high tone motor 2; loudness is strength.",
  },
  screen: {
    label: "Screen only",
    limits: "Seen, not felt. The playhead and the playing step.",
  },
};

export const OUTPUT_ORDER: readonly OutputChoice[] = ["auto", "controller", "vibration", "sound", "screen"];

/**
 * Whether a gamepad's actuator can play "dual-rumble". Newer browsers list `effects`, older
 * Chromium reports `type`. With neither, an actuator is taken as dual-rumble, as browsers
 * shipped only that kind before adding those fields.
 */
export function hasDualRumble(actuator: { effects?: readonly string[]; type?: string } | null | undefined): boolean {
  if (!actuator) return false;
  if (Array.isArray(actuator.effects)) return actuator.effects.includes("dual-rumble");
  if (typeof actuator.type === "string") return actuator.type === "dual-rumble";
  return true;
}

/** Shortens a gamepad id: browsers add vendor codes in brackets. */
export function gamepadName(id: string): string {
  return id.replace(/\s*\(.*\)\s*$/, "").trim() || id;
}

export function detectCapabilities(platform: PlatformSnapshot): Capabilities {
  return {
    controller: controllerCapability(platform),
    vibration: vibrationCapability(platform),
    sound: soundCapability(platform),
    screen: { output: "screen", api: true, hardware: "found", device: "", usable: true, status: "Always available." },
  };
}

function controllerCapability({ rumbleApi, gamepads }: PlatformSnapshot): Capability {
  const base = { output: "controller", api: rumbleApi } as const;
  if (!rumbleApi) {
    return {
      ...base,
      hardware: "unknown",
      device: "",
      usable: false,
      status: "This browser cannot rumble controllers. Chromium browsers such as Chrome and Edge can.",
    };
  }
  const pad = gamepads.find((gamepad) => gamepad.rumble);
  if (pad) {
    const device = gamepadName(pad.id);
    return { ...base, hardware: "found", device, usable: true, status: `${device} is connected.` };
  }
  const first = gamepads[0];
  if (first) {
    const device = gamepadName(first.id);
    return { ...base, hardware: "no-rumble", device, usable: false, status: `${device} has no rumble this browser can use.` };
  }
  return {
    ...base,
    hardware: "not-found",
    device: "",
    usable: false,
    status: "None found. Connect one and press any button on it.",
  };
}

function vibrationCapability({ vibrationApi }: PlatformSnapshot): Capability {
  if (!vibrationApi) {
    return {
      output: "vibration",
      api: false,
      hardware: "unknown",
      device: "",
      usable: false,
      status: "This browser cannot vibrate. Safari, including every iPhone browser, and Firefox lack the API.",
    };
  }
  return {
    output: "vibration",
    api: true,
    hardware: "unknown",
    device: "",
    usable: true,
    status: "The browser cannot tell whether this device has a vibration motor.",
  };
}

function soundCapability({ audioApi }: PlatformSnapshot): Capability {
  return {
    output: "sound",
    api: audioApi,
    hardware: "unknown",
    device: "",
    usable: audioApi,
    status: audioApi ? "Plays through this device's speakers or headphones." : "This browser cannot play sound previews.",
  };
}

/**
 * Picks the output Play will use.
 * Auto prefers a controller with rumble, then vibration on touch devices that have the API,
 * then the screen. Auto never picks sound, so Studio never makes noise unasked.
 * A chosen output that cannot play falls back to the screen, and the note says why.
 */
export function resolveOutput(choice: OutputChoice, capabilities: Capabilities, touchPrimary: boolean): Target {
  if (choice === "auto") {
    const controller = capabilities.controller;
    if (controller.usable) return { output: "controller", device: controller.device, note: "" };
    if (capabilities.vibration.usable && touchPrimary) return { output: "vibration", device: "", note: "" };
    return { output: "screen", device: "", note: "" };
  }
  const capability = capabilities[choice];
  if (capability.usable) return { output: choice, device: capability.device, note: "" };
  return {
    output: "screen",
    device: "",
    note: `${OUTPUT_INFO[choice].label}: ${capability.status} Playing on screen only.`,
  };
}

/** Reads a saved choice, accepting only known values. */
export function parseOutputChoice(value: string | null): OutputChoice {
  return OUTPUT_ORDER.find((choice) => choice === value) ?? "auto";
}
