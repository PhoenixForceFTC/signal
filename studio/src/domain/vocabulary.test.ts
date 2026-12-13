import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { serializePattern, totalDurationMs, validatePattern } from "./pattern";
import { PRESETS } from "./presets";
import { VOCABULARY, VOCABULARY_GROUP, vocabularyEntry } from "./vocabulary";

const folder = new URL("../../../spec/v1/vocabulary/", import.meta.url);

it("matches the shared files, which Core is also tested against", () => {
  const files = readdirSync(folder).filter((name) => name.endsWith(".json")).sort();
  expect(files).toHaveLength(VOCABULARY.length);
  const texts = files.map((file) => readFileSync(new URL(file, folder), "utf8"));
  expect(VOCABULARY.map((entry) => serializePattern(entry.pattern))).toEqual(texts);
});

it("every pattern is valid and short enough for a match", () => {
  for (const { pattern } of VOCABULARY) {
    expect(validatePattern(pattern)).toMatchObject({ ok: true });
    expect(totalDurationMs(pattern)).toBeLessThanOrEqual(1500);
  }
});

it("no two patterns share a rhythm, so none differs only in strength", () => {
  const rhythms = VOCABULARY.map(({ pattern }) =>
    pattern.steps.map((step) => `${step.motor1 + step.motor2 > 0 ? "+" : "-"}${step.durationMs}`).join(),
  );
  expect(new Set(rhythms).size).toBe(VOCABULARY.length);
});

it("ids, meanings and names are unique, and names differ from the presets", () => {
  expect(new Set(VOCABULARY.map((entry) => entry.id)).size).toBe(VOCABULARY.length);
  expect(new Set(VOCABULARY.map((entry) => entry.meaning)).size).toBe(VOCABULARY.length);
  const presetNames = new Set(PRESETS.map((pattern) => pattern.name));
  for (const { pattern } of VOCABULARY) expect(presetNames.has(pattern.name), pattern.name).toBe(false);
});

it("stays small enough to learn", () => {
  expect(VOCABULARY.length).toBeLessThanOrEqual(7);
});

it("is offered in the picker and found by id", () => {
  expect(VOCABULARY_GROUP.patterns).toHaveLength(VOCABULARY.length);
  expect(vocabularyEntry("fault")?.priority).toBe("CRITICAL");
  expect(vocabularyEntry("nope")).toBeUndefined();
});
