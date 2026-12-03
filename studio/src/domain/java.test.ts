import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { javaClassName, toJava } from "./java";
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
  ])("%s becomes %s", (name, expected) => expect(javaClassName(name)).toBe(expected));
});
