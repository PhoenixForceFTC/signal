import { describe, expect, it } from "vitest";
import type { Pattern } from "../domain/pattern";
import { channelState, ripplesDue } from "./channels";

const pattern: Pattern = {
  version: 1,
  name: "Shooter ready",
  description: "",
  steps: [
    { motor1: 0, motor2: 0.4, durationMs: 350 },
    { motor1: 0, motor2: 0, durationMs: 60 },
    { motor1: 1, motor2: 1, durationMs: 140 },
  ],
};

describe("channelState", () => {
  it("follows the playhead during playback, each motor on its own", () => {
    expect(channelState(pattern, 100, 2)).toMatchObject({ motor1: 0, motor2: 0.4, index: 0, startMs: 0, endMs: 350, playing: true });
    expect(channelState(pattern, 380, 0)).toMatchObject({ motor1: 0, motor2: 0, index: 1, startMs: 350, endMs: 410 });
    expect(channelState(pattern, 410, 0)).toMatchObject({ motor1: 1, motor2: 1, index: 2 });
  });

  it("shows nothing past the end", () => {
    expect(channelState(pattern, 550, 0)).toMatchObject({ motor1: 0, motor2: 0, index: -1 });
  });

  it("mirrors the selected step when stopped", () => {
    expect(channelState(pattern, null, 2)).toMatchObject({ motor1: 1, motor2: 1, index: 2, playing: false, elapsedMs: null });
    expect(channelState(pattern, null, 9).index).toBe(2);
  });
});

describe("ripplesDue", () => {
  it("starts one ripple at the onset", () => {
    expect(ripplesDue(-16, 0, 0, 350, 120)).toBe(1);
  });

  it("then one per interval while the step lasts", () => {
    expect(ripplesDue(0, 119, 0, 350, 120)).toBe(0);
    expect(ripplesDue(119, 121, 0, 350, 120)).toBe(1);
    expect(ripplesDue(0, 350, 0, 350, 120)).toBe(2);
  });

  it("starts none outside the step or when time has not moved", () => {
    expect(ripplesDue(350, 400, 0, 350, 120)).toBe(0);
    expect(ripplesDue(100, 100, 0, 350, 120)).toBe(0);
  });

  it("does not depend on the frame rate", () => {
    let frames = 0;
    for (let t = 0; t < 350; t += 16.7) frames += ripplesDue(t - 16.7, t, 0, 350, 120);
    expect(frames).toBe(ripplesDue(-1, 350, 0, 350, 120));
  });
});
