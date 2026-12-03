import { useSyncExternalStore } from "react";

/**
 * Optional controller rumble through the browser's Gamepad API.
 * This is a preview only. It does not go through the FTC Driver Station and may feel different.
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

/** Finds the first connected controller that can rumble. */
export function findRumble(): GamepadHapticActuator | null {
  if (!browserCanRumble) return null;
  // Browsers return no actuator for controllers without rumble, whatever the TypeScript types say.
  return connectedGamepads().find((gamepad) => gamepad.vibrationActuator)?.vibrationActuator ?? null;
}

function readStatus(): ControllerStatus {
  if (!browserCanRumble) return "unsupported";
  if (findRumble()) return "ready";
  return connectedGamepads().length > 0 ? "no-rumble" : "none";
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("gamepadconnected", onChange);
  window.addEventListener("gamepaddisconnected", onChange);
  return () => {
    window.removeEventListener("gamepadconnected", onChange);
    window.removeEventListener("gamepaddisconnected", onChange);
  };
}

export function useControllerStatus(): ControllerStatus {
  return useSyncExternalStore(subscribe, readStatus);
}
