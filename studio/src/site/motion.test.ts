import { describe, expect, it } from "vitest";
import { totalDurationMs, type Pattern } from "../domain/pattern";
import { PRESETS } from "../domain/presets";
import { stepIndexAt } from "../domain/timeline";
import { VOCABULARY } from "../domain/vocabulary";
import { easeInOutCubic, easeOutExpo, flashesPerSecond, follow, loopPosition, segment } from "./motion";

/** Relative luminance of an sRGB colour, as WCAG defines it. */
function luminance(hex: string): number {
  const channel = (offset: number) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

// The 3D shell mixes toward orange by 85 % of a motor's level, in linear light, so luminance
// moves in a straight line with the level. A 10 % luminance change is this much level:
const SWING = 0.85 * (luminance("#dcd7cc") - luminance("#ff4f00"));
const FLASH_LEVEL = 0.1 / SWING;

/** A motor's level every `dt` ms over three plays with the homepage's gap, through `follow`. */
function followed(pattern: Pattern, motor: "motor1" | "motor2", dt = 4, gapMs = 1100): number[] {
  const length = totalDurationMs(pattern);
  const levels: number[] = [];
  let level = 0;
  for (let t = 0; t < 3 * (length + gapMs); t += dt) {
    const at = loopPosition(t, length, gapMs, 3).elapsedMs;
    const step = at === null ? undefined : pattern.steps[stepIndexAt(pattern, at)];
    level = follow(level, step?.[motor] ?? 0, dt);
    levels.push(level);
  }
  return levels;
}

describe("motion curves", () => {
  it("start at 0 and end at 1", () => {
    for (const ease of [easeOutExpo, easeInOutCubic]) {
      expect(ease(0)).toBeCloseTo(0, 2);
      expect(ease(1)).toBe(1);
      expect(ease(0.5)).toBeGreaterThan(0);
      expect(ease(0.5)).toBeLessThan(1);
    }
  });

  it("maps a part of a sequence to 0..1", () => {
    expect(segment(0.1, 0.2, 0.6)).toBe(0);
    expect(segment(0.4, 0.2, 0.6)).toBeCloseTo(0.5);
    expect(segment(0.9, 0.2, 0.6)).toBe(1);
    expect(segment(0.5, 0.5, 0.5)).toBe(1);
  });
});

describe("loopPosition", () => {
  it("plays, waits, then rests with the trail full", () => {
    expect(loopPosition(100, 320, 1000, 3)).toEqual({ elapsedMs: 100, trailMs: 100, play: 0, resting: false });
    expect(loopPosition(500, 320, 1000, 3)).toEqual({ elapsedMs: null, trailMs: 320, play: 0, resting: false });
    expect(loopPosition(1320 + 50, 320, 1000, 3).elapsedMs).toBe(50);
    expect(loopPosition(3 * 1320, 320, 1000, 3)).toEqual({ elapsedMs: null, trailMs: 320, play: 3, resting: true });
  });
});

describe("follow", () => {
  it("rises quickly and falls slowly", () => {
    const up = follow(0, 1, 30);
    const down = follow(1, 0, 30);
    expect(up).toBeGreaterThan(0.6);
    expect(1 - down).toBeLessThan(0.2);
    expect(follow(0.5, 1, 0)).toBe(0.5);
  });
});

describe("flash safety (WCAG 2.3.1)", () => {
  it("counts an on-off strobe as flashes", () => {
    // 10 on/off cycles a second, sampled every 10 ms.
    const strobe = Array.from({ length: 100 }, (_, i) => (Math.floor(i / 5) % 2 === 0 ? 1 : 0));
    expect(flashesPerSecond(strobe, 10, 0.3)).toBeGreaterThanOrEqual(9);
    expect(flashesPerSecond(strobe.map(() => 1), 10, 0.3)).toBe(0);
  });

  it("turns a fast stutter, which would strobe, into a flicker", () => {
    const stutter: Pattern = {
      version: 1,
      name: "Stutter",
      description: "",
      steps: Array.from({ length: 16 }, (_, i) => ({ motor1: i % 2 === 0 ? 1 : 0, motor2: 0, durationMs: 60 })),
    };
    const raw: number[] = [];
    for (let t = 0; t < 960; t += 4) raw.push(stutter.steps[stepIndexAt(stutter, t)]?.motor1 ?? 0);
    expect(flashesPerSecond(raw, 4, FLASH_LEVEL)).toBeGreaterThan(3);
    expect(flashesPerSecond(followed(stutter, "motor1"), 4, FLASH_LEVEL)).toBeLessThanOrEqual(3);
  });

  it("keeps every grip at three flashes a second or fewer, for every pattern", () => {
    const patterns = [...PRESETS, ...VOCABULARY.map((entry) => entry.pattern)];
    for (const pattern of patterns) {
      for (const motor of ["motor1", "motor2"] as const) {
        expect(flashesPerSecond(followed(pattern, motor), 4, FLASH_LEVEL), `${pattern.name}, ${motor}`).toBeLessThanOrEqual(3);
      }
    }
  });
});
