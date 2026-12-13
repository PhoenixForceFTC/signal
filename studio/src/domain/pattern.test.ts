import { readdirSync, readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020";
import { describe, expect, it } from "vitest";
import { LIMITS, parsePattern, serializePattern, validatePattern } from "./pattern";
import { PRESETS } from "./presets";

const specFolder = new URL("../../../spec/v1/", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, specFolder), "utf8");
const fixtures = (kind: "valid" | "invalid") =>
  readdirSync(new URL(`fixtures/${kind}/`, specFolder)).map((file) => ({
    file,
    json: read(`fixtures/${kind}/${file}`),
  }));

const matchesSchema = new Ajv2020().compile(JSON.parse(read("pattern.schema.json")));

const step = { motor1: 1, motor2: 0, durationMs: 100 };
const valid = { version: 1, name: "Test", description: "", steps: [step] };

/** What every reader must produce. SIGNAL Core's Java tests check the same file. */
const expected = JSON.parse(read("fixtures/expected.json")) as {
  valid: Record<string, { name: string; description: string; steps: [number, number, number][] }>;
  invalid: Record<string, string[]>;
};

/** The schema check, or false for text that is not JSON at all. */
function schemaAccepts(json: string): boolean {
  try {
    return matchesSchema(JSON.parse(json));
  } catch {
    return false;
  }
}

describe("shared spec fixtures", () => {
  it.each(fixtures("valid"))("accepts $file", ({ file, json }) => {
    const result = parsePattern(json);
    expect(schemaAccepts(json)).toBe(true);
    const want = expected.valid[file];
    expect(want, `${file} needs an entry in fixtures/expected.json`).toBeDefined();
    expect(result).toEqual({
      ok: true,
      pattern: {
        version: 1,
        name: want?.name,
        description: want?.description,
        steps: want?.steps.map(([motor1, motor2, durationMs]) => ({ motor1, motor2, durationMs })),
      },
    });
  });

  it.each(fixtures("invalid"))("rejects $file", ({ file, json }) => {
    expect(schemaAccepts(json)).toBe(false);
    expect(expected.invalid[file], `${file} needs an entry in fixtures/expected.json`).toBeDefined();
    expect(parsePattern(json)).toEqual({ ok: false, errors: expected.invalid[file] });
  });

  it("has no expectations for missing files", () => {
    expect(Object.keys(expected.valid).sort()).toEqual(fixtures("valid").map(({ file }) => file).sort());
    expect(Object.keys(expected.invalid).sort()).toEqual(fixtures("invalid").map(({ file }) => file).sort());
  });
});

describe("validator and JSON Schema agree at the limits", () => {
  const { nameLength, descriptionLength, steps, durationMs } = LIMITS;
  it.each([
    ["longest name", { ...valid, name: "x".repeat(nameLength) }, true],
    ["name too long", { ...valid, name: "x".repeat(nameLength + 1) }, false],
    ["emoji count as one character", { ...valid, name: "🤖".repeat(nameLength) }, true],
    ["longest description", { ...valid, description: "x".repeat(descriptionLength) }, true],
    ["description too long", { ...valid, description: "x".repeat(descriptionLength + 1) }, false],
    ["most steps", { ...valid, steps: Array(steps).fill(step) }, true],
    ["too many steps", { ...valid, steps: Array(steps + 1).fill(step) }, false],
    ["longest step", { ...valid, steps: [{ ...step, durationMs }] }, true],
    ["step too long", { ...valid, steps: [{ ...step, durationMs: durationMs + 1 }] }, false],
    ["zero duration", { ...valid, steps: [{ ...step, durationMs: 0 }] }, false],
    ["negative power", { ...valid, steps: [{ ...step, motor2: -0.1 }] }, false],
    ["null step", { ...valid, steps: [null] }, false],
    ["array", [], false],
    ["null", null, false],
  ])("%s", (_label, input, expected) => {
    expect(validatePattern(input).ok).toBe(expected);
    expect(matchesSchema(input)).toBe(expected);
  });
});

describe("validatePattern", () => {
  it("reports every problem", () => {
    const result = validatePattern({ ...valid, name: "", steps: [{ motor1: 2, motor2: -1, durationMs: 0 }] });
    expect(result.ok ? [] : result.errors).toHaveLength(4);
  });

  it("rejects NaN and Infinity", () => {
    expect(validatePattern({ ...valid, steps: [{ ...step, motor1: NaN }] }).ok).toBe(false);
    expect(validatePattern({ ...valid, steps: [{ ...step, durationMs: Infinity }] }).ok).toBe(false);
  });
});

describe("JSON text", () => {
  it("explains text that is not JSON", () => {
    expect(parsePattern("{oops")).toEqual({ ok: false, errors: ["This file is not valid JSON."] });
  });

  it.each(PRESETS.map((pattern) => ({ name: pattern.name, pattern })))("round-trips $name", ({ pattern }) => {
    expect(parsePattern(serializePattern(pattern))).toEqual({ ok: true, pattern });
  });

  it("ignores the field order of its input", () => {
    const shuffled = validatePattern({
      steps: [{ durationMs: 100, motor2: 0, motor1: 1 }],
      description: "",
      name: "Test",
      version: 1,
    });
    const normal = validatePattern(valid);
    if (!shuffled.ok || !normal.ok) throw new Error("Both patterns should be valid");
    expect(serializePattern(shuffled.pattern)).toBe(serializePattern(normal.pattern));
  });

  it("writes exactly the published fixture", () => {
    const json = read("fixtures/valid/target-locked.json");
    const result = parsePattern(json);
    expect(result.ok && serializePattern(result.pattern)).toBe(json);
  });
});
