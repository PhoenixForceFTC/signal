import { expect, it } from "vitest";
import { PRESETS } from "./domain/presets";
import { loadPatterns, savePatterns } from "./storage";

const KEY = "signal.patterns.v1";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  } as Storage;
  return { data, open: () => storage };
}

const blocked = (): Storage => {
  throw new Error("SecurityError");
};

it("starts empty and round-trips patterns", () => {
  const { open } = memoryStorage();
  expect(loadPatterns(open)).toEqual({ patterns: [], problem: null });
  expect(savePatterns(open, PRESETS)).toBe(true);
  expect(loadPatterns(open)).toEqual({ patterns: PRESETS, problem: null });
});

it.each([
  ["not JSON", "{oops", 0],
  ["one bad entry", JSON.stringify([PRESETS[0], { version: 9 }]), 1],
])("keeps good patterns and backs up the original: %s", (_label, raw, kept) => {
  const { data, open } = memoryStorage({ [KEY]: raw });
  const loaded = loadPatterns(open);
  expect(loaded.patterns).toHaveLength(kept);
  expect(loaded.problem).not.toBeNull();
  expect(data.get(`${KEY}.backup`)).toBe(raw);
});

it("reports blocked storage instead of crashing", () => {
  expect(loadPatterns(blocked).problem).toContain("blocking");
  expect(savePatterns(blocked, PRESETS)).toBe(false);
});
