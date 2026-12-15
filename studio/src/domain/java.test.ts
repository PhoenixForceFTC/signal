import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { coreRegisterLine, javaClassName, javaEventName, toCoreJava, toJava } from "./java";
import { parsePattern, type Pattern } from "./pattern";

const pattern: Pattern = {
  version: 1,
  name: "Test",
  description: "",
  steps: [{ motor1: 0.333, motor2: 1, durationMs: 250 }],
};

describe("toJava", () => {
  it("turns the published fixture into the published example", () => {
    const root = new URL("../../../", import.meta.url);
    const json = readFileSync(new URL("spec/v1/fixtures/valid/target-locked.json", root), "utf8");
    const example = readFileSync(new URL("examples/TargetLockedRumble.java", root), "utf8");
    const result = parsePattern(json);
    expect(result.ok && toJava(result.pattern)).toBe(example);
  });

  it("writes powers as Java doubles and durations as ints", () => {
    expect(toJava(pattern)).toContain(".addStep(0.333, 1.0, 250)");
  });

  it("keeps hostile text inside the comment", () => {
    const java = toJava({ ...pattern, name: "*/ evil", description: "C:\\users \\u002a/ */ é 🤖\nnext @x <b>" });
    expect(java).toMatch(/^[\n -~]*$/); // ASCII only
    expect(java).not.toContain("\\");
    expect(java.match(/\*\//g)).toHaveLength(1);
  });
});

describe("javaClassName", () => {
  it.each([
    ["Target locked", "TargetLockedRumble"],
    ["3 blips", "Pattern3BlipsRumble"],
    ["class", "ClassRumble"],
    ["Gamepad", "GamepadRumble"],
    ["Café-alert!", "CafeAlertRumble"],
    ["警告", "CustomRumble"],
    ["Shot rumble", "ShotRumble"],
    ["Rumble", "RumbleRumble"],
  ])("%s becomes %s", (name, expected) => expect(javaClassName(name)).toBe(expected));

  it("does not repeat a suffix the name already ends with", () => {
    expect(javaClassName("Untitled pattern", "Pattern")).toBe("UntitledPattern");
    expect(javaClassName("Untitled pattern")).toBe("UntitledPatternRumble");
  });
});

describe("toCoreJava", () => {
  it("turns the published fixture into the published SIGNAL Core example", () => {
    const root = new URL("../../../", import.meta.url);
    const json = readFileSync(new URL("spec/v1/fixtures/valid/target-locked.json", root), "utf8");
    const example = readFileSync(new URL("examples/core/TargetLockedPattern.java", root), "utf8");
    const result = parsePattern(json);
    expect(result.ok && toCoreJava(result.pattern)).toBe(example);
  });

  it("writes the same steps as the FTC SDK export", () => {
    expect(toCoreJava(pattern)).toContain(".step(0.333, 1.0, 250)");
    expect(toCoreJava(pattern)).not.toContain(".description(");
  });

  it("keeps hostile names inside an ASCII string literal", () => {
    const java = toCoreJava({ ...pattern, name: 'Say "hi" \\u0022 é 🤖', description: "line\nbreak\ttab" });
    expect(java).toMatch(/^[\n -~]*$/); // ASCII only
    expect(java).toContain('Pattern.builder("Say \\"hi\\" \\\\u0022 \\u00e9 \\ud83e\\udd16")');
    expect(java).toContain('.description("line\\012break\\011tab")');
  });

  it("suggests a register line with a readable event name", () => {
    expect(coreRegisterLine({ ...pattern, name: "Target locked" })).toBe(
      'signal.register("targetLocked", TargetLockedPattern.PATTERN);',
    );
  });
});

describe("javaEventName", () => {
  it.each([
    ["Target locked", "targetLocked"],
    ["Shooter READY", "shooterREADY"],
    ["3 blips", "3Blips"],
    ["警告", "event"],
  ])("%s becomes %s", (name, expected) => expect(javaEventName(name)).toBe(expected));
});

it("names Core classes with a Pattern suffix", () => {
  expect(javaClassName("Target locked", "Pattern")).toBe("TargetLockedPattern");
  expect(javaClassName("警告", "Pattern")).toBe("CustomPattern");
});
