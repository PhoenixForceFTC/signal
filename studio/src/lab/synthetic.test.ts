import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { findTrialProblems, summarizeReaction } from "./analytics";
import { parseSession } from "./session";
import { syntheticSessions } from "./synthetic";

const ids = ["acquired", "released", "ready", "shot"];

it("every synthetic session is labelled synthetic and valid", () => {
  const sessions = syntheticSessions(ids);
  expect(sessions).toHaveLength(16);
  for (const session of sessions) {
    expect(session.dataSource).toBe("synthetic");
    expect(session.participantId.startsWith("SYN")).toBe(true);
    expect(parseSession(JSON.parse(JSON.stringify(session))).ok).toBe(true);
    expect(findTrialProblems(session, ids).filter((problem) => !problem.message.includes("anticipation"))).toEqual([]);
  }
});

it("is reproducible", () => {
  expect(syntheticSessions(ids)).toEqual(syntheticSessions(ids));
});

it("builds in no difference between conditions", () => {
  const sessions = syntheticSessions(ids, 30);
  const median = (condition: string) => {
    const times = sessions
      .filter((session) => session.kind === "reaction" && session.condition === condition)
      .map((session) => summarizeReaction(session, ids).times.median ?? 0);
    return times.reduce((a, b) => a + b, 0) / times.length;
  };
  expect(Math.abs(median("A") - median("B"))).toBeLessThan(30);
});

/** Research code is a separate page. Studio's editor must not depend on it, and vice versa for Core. */
it("Studio's editor does not import SIGNAL Lab", () => {
  const src = new URL("../", import.meta.url);
  const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter(
    (file) => /\.(ts|tsx)$/.test(file) && !file.startsWith("lab"),
  );
  expect(files.length).toBeGreaterThan(10);
  for (const file of files) {
    const text = readFileSync(new URL(file, src), "utf8");
    expect(text, file).not.toMatch(/from\s+["'][./]*lab\//);
  }
});
