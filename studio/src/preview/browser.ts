import { createControllerAdapter, type RumbleGamepad } from "./adapters/controller";
import { createScreenAdapter } from "./adapters/screen";
import { createSoundAdapter } from "./adapters/sound";
import { createVibrationAdapter } from "./adapters/vibration";
import { detectCapabilities, hasDualRumble, parseOutputChoice, type PlatformSnapshot } from "./capabilities";
import { PreviewEngine } from "./engine";
import type { Capabilities, OutputChoice } from "./types";

/**
 * The only preview file that touches real browser APIs. Everything it reads is what the
 * browser reports. Nothing is assumed or simulated.
 */

function connectedGamepads(): Gamepad[] {
  try {
    return navigator.getGamepads().filter((gamepad) => gamepad !== null);
  } catch {
    return []; // A page embedded in an iframe can be refused access.
  }
}

function rumbleApi(): boolean {
  return (
    "getGamepads" in navigator &&
    "GamepadHapticActuator" in window &&
    "playEffect" in GamepadHapticActuator.prototype
  );
}

export function readPlatform(): PlatformSnapshot {
  const canRumble = rumbleApi();
  return {
    rumbleApi: canRumble,
    gamepads: connectedGamepads().map((gamepad) => ({
      index: gamepad.index,
      id: gamepad.id,
      // Browsers return no actuator for controllers without rumble, whatever the TypeScript types say.
      rumble: canRumble && hasDualRumble(gamepad.vibrationActuator as RumbleGamepad["vibrationActuator"]),
    })),
    vibrationApi: "vibrate" in navigator && typeof navigator.vibrate === "function",
    touchPrimary: window.matchMedia?.("(pointer: coarse)").matches ?? false,
    audioApi: typeof window.AudioContext === "function",
  };
}

let cached: { key: string; platform: PlatformSnapshot; capabilities: Capabilities } | null = null;

/** Same object until something changes, as useSyncExternalStore requires. */
function current() {
  const platform = readPlatform();
  const key = JSON.stringify(platform);
  if (cached?.key !== key) cached = { key, platform, capabilities: detectCapabilities(platform) };
  return cached;
}

export const readCapabilities = (): Capabilities => current().capabilities;
export const readTouchPrimary = (): boolean => current().platform.touchPrimary;

/** Calls `onChange` when a controller connects or disconnects. */
export function subscribeToHardware(onChange: () => void): () => void {
  window.addEventListener("gamepadconnected", onChange);
  window.addEventListener("gamepaddisconnected", onChange);
  return () => {
    window.removeEventListener("gamepadconnected", onChange);
    window.removeEventListener("gamepaddisconnected", onChange);
  };
}

/** True during a click or key press. Browsers without the API only call Play from those anyway. */
export function userActivated(): boolean {
  return navigator.userActivation?.isActive ?? true;
}

let audio: AudioContext | null = null;

export function createBrowserEngine(): PreviewEngine {
  return new PreviewEngine(
    [
      createScreenAdapter({
        request: (callback) => requestAnimationFrame(callback),
        cancel: (id) => cancelAnimationFrame(id),
      }),
      createControllerAdapter({
        list: () => connectedGamepads() as RumbleGamepad[],
        onDisconnect(listener) {
          const onEvent = (event: GamepadEvent) => listener(event.gamepad.index);
          window.addEventListener("gamepaddisconnected", onEvent);
          return () => window.removeEventListener("gamepaddisconnected", onEvent);
        },
      }),
      createVibrationAdapter((pattern) => navigator.vibrate(pattern)),
      createSoundAdapter(() => (audio ??= new AudioContext())),
    ],
    {
      now: () => performance.now(),
      setTimeout: (task, ms) => window.setTimeout(task, ms),
      clearTimeout: (id) => window.clearTimeout(id as number),
    },
  );
}

const CHOICE_KEY = "signal.previewOutput";

export function loadOutputChoice(): OutputChoice {
  try {
    return parseOutputChoice(window.localStorage.getItem(CHOICE_KEY));
  } catch {
    return "auto";
  }
}

export function saveOutputChoice(choice: OutputChoice): void {
  try {
    window.localStorage.setItem(CHOICE_KEY, choice);
  } catch {
    // Not worth a message: the choice still applies until the page is closed.
  }
}
