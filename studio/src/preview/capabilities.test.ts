import { describe, expect, it } from "vitest";
import {
  detectCapabilities,
  gamepadName,
  hasDualRumble,
  parseOutputChoice,
  resolveOutput,
  type PlatformSnapshot,
} from "./capabilities";

const NOTHING: PlatformSnapshot = { rumbleApi: false, gamepads: [], vibrationApi: false, touchPrimary: false, audioApi: false };
const XBOX = { index: 0, id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", rumble: true };

describe("detectCapabilities", () => {
  it("never claims hardware a browser without the APIs cannot see", () => {
    const caps = detectCapabilities(NOTHING);
    expect(caps.controller).toMatchObject({ api: false, usable: false, hardware: "unknown" });
    expect(caps.vibration).toMatchObject({ api: false, usable: false, hardware: "unknown" });
    expect(caps.sound).toMatchObject({ api: false, usable: false });
    expect(caps.screen).toMatchObject({ api: true, usable: true });
  });

  it("separates the rumble API from a connected controller", () => {
    expect(detectCapabilities({ ...NOTHING, rumbleApi: true }).controller).toMatchObject({
      api: true,
      hardware: "not-found",
      usable: false,
    });
  });

  it("names a connected controller with rumble", () => {
    expect(detectCapabilities({ ...NOTHING, rumbleApi: true, gamepads: [XBOX] }).controller).toMatchObject({
      hardware: "found",
      device: "Xbox Wireless Controller",
      usable: true,
    });
  });

  it("reports a controller without rumble, and prefers one with rumble", () => {
    const f310 = { index: 0, id: "Logitech Gamepad F310", rumble: false };
    expect(detectCapabilities({ ...NOTHING, rumbleApi: true, gamepads: [f310] }).controller).toMatchObject({
      hardware: "no-rumble",
      usable: false,
    });
    expect(
      detectCapabilities({ ...NOTHING, rumbleApi: true, gamepads: [f310, { ...XBOX, index: 1 }] }).controller.device,
    ).toBe("Xbox Wireless Controller");
  });

  it("treats vibration hardware as unknown even when the API exists", () => {
    expect(detectCapabilities({ ...NOTHING, vibrationApi: true }).vibration).toMatchObject({
      api: true,
      hardware: "unknown",
      usable: true,
    });
  });
});

describe("hasDualRumble", () => {
  it("reads the effects list, then the older type field", () => {
    expect(hasDualRumble({ effects: ["dual-rumble", "trigger-rumble"] })).toBe(true);
    expect(hasDualRumble({ effects: ["trigger-rumble"] })).toBe(false);
    expect(hasDualRumble({ type: "dual-rumble" })).toBe(true);
    expect(hasDualRumble({ type: "vibration" })).toBe(false);
    expect(hasDualRumble({})).toBe(true);
    expect(hasDualRumble(null)).toBe(false);
    expect(hasDualRumble(undefined)).toBe(false);
  });
});

it("shortens controller names", () => {
  expect(gamepadName(XBOX.id)).toBe("Xbox Wireless Controller");
  expect(gamepadName("(only brackets)")).toBe("(only brackets)");
});

describe("resolveOutput", () => {
  const all: PlatformSnapshot = { rumbleApi: true, gamepads: [XBOX], vibrationApi: true, touchPrimary: true, audioApi: true };

  it("auto prefers a controller, then vibration on touch devices, then the screen", () => {
    expect(resolveOutput("auto", detectCapabilities(all), true).output).toBe("controller");
    const noPad = detectCapabilities({ ...all, gamepads: [] });
    expect(resolveOutput("auto", noPad, true).output).toBe("vibration");
    expect(resolveOutput("auto", noPad, false).output).toBe("screen");
  });

  it("auto never picks sound", () => {
    expect(resolveOutput("auto", detectCapabilities({ ...NOTHING, audioApi: true }), false).output).toBe("screen");
  });

  it("keeps a usable manual choice", () => {
    expect(resolveOutput("sound", detectCapabilities(all), false)).toEqual({ output: "sound", device: "", note: "" });
    expect(resolveOutput("controller", detectCapabilities(all), false).device).toBe("Xbox Wireless Controller");
  });

  it("falls back to the screen and says why", () => {
    const target = resolveOutput("vibration", detectCapabilities(NOTHING), false);
    expect(target.output).toBe("screen");
    expect(target.note).toMatch(/^Phone vibration: This browser cannot vibrate\..*Playing on screen only\.$/);
  });
});

it("accepts only known saved choices", () => {
  expect(parseOutputChoice("sound")).toBe("sound");
  expect(parseOutputChoice("laser")).toBe("auto");
  expect(parseOutputChoice(null)).toBe("auto");
});
