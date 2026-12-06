import { useSyncExternalStore } from "react";

/**
 * Optional controller rumble through the browser's Gamepad API.
 * Everything here reports what the browser says. Nothing is assumed or simulated.
 * It does not go through the FTC Driver Station and may feel different.
 */

export type ControllerStatus = "unsupported" | "none" | "no-rumble" | "ready";

const browserCanRumble =
  "getGamepads" in navigator &&
  "GamepadHapticActuator" in window &&
  "playEffect" in GamepadHapticActuator.prototype;

function connectedGamepads(): Gamepad[] {
  try {
    return navigator.getGamepads().filter((gamepad) => gamepad !== null);
  } catch {
    return []; // A page embedded in an iframe can be refused access.
  }
}

function rumbleGamepad(): Gamepad | undefined {
  if (!browserCanRumble) return undefined;
  // Browsers return no actuator for controllers without rumble, whatever the TypeScript types say.
  return connectedGamepads().find((gamepad) => gamepad.vibrationActuator);
}

/** The first connected controller that can rumble. */
export function findRumble(): GamepadHapticActuator | null {
  return rumbleGamepad()?.vibrationActuator ?? null;
}

function readStatus(): ControllerStatus {
  if (!browserCanRumble) return "unsupported";
  if (rumbleGamepad()) return "ready";
  return connectedGamepads().length > 0 ? "no-rumble" : "none";
}

/**
 * The name the browser gives the controller that would rumble, or else the first one connected.
 * Shortened: browsers add vendor codes in brackets.
 */
function readName(): string {
  const id = (rumbleGamepad() ?? connectedGamepads()[0])?.id ?? "";
  return id.replace(/\s*\(.*\)\s*$/, "").trim() || id;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("gamepadconnected", onChange);
  window.addEventListener("gamepaddisconnected", onChange);
  return () => {
    window.removeEventListener("gamepadconnected", onChange);
    window.removeEventListener("gamepaddisconnected", onChange);
  };
}

export function useController(): { status: ControllerStatus; name: string } {
  return {
    status: useSyncExternalStore(subscribe, readStatus),
    name: useSyncExternalStore(subscribe, readName),
  };
}
