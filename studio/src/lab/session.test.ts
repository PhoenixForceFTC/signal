import { describe, expect, it } from "vitest";
import {
  checkIdentity,
  checkSettings,
  DEFAULT_SETTINGS,
  isAnonymousId,
  newSessionId,
  nextParticipantId,
  parseSession,
} from "./session";
import { makeSession } from "./testing";

const known = ["acquired", "released", "ready"];

describe("anonymous participant codes", () => {
  it.each(["P01", "p7", "D-12", "SYN03", "ABC1234"])("accepts %s", (id) => expect(isAnonymousId(id)).toBe(true));
  it.each(["", "Max", "Jane Doe", "max@example.com", "P", "12", "P 01", "PPPP1", "P12345"])("refuses %j", (id) =>
    expect(isAnonymousId(id)).toBe(false),
  );

  it("suggests the next free code", () => {
    expect(nextParticipantId([])).toBe("P01");
    expect(nextParticipantId(["P01", "p02", "P04"])).toBe("P03");
  });

  it("explains a name in the participant field", () => {
    expect(checkIdentity("Jane", "A", "Sony DualShock 4")).toEqual(["Use an anonymous participant code such as P07, never a name."]);
    expect(checkIdentity("P01", " ", "Mystery pad")).toEqual(["Name the condition, such as A, B or pilot.", "Choose the controller model."]);
    expect(checkIdentity("P01", "B", "Xbox controller")).toEqual([]);
  });
});

describe("settings", () => {
  it("accepts the defaults with patterns chosen", () => {
    const settings = { ...DEFAULT_SETTINGS, patternIds: known };
    expect(checkSettings("recognition", settings, known)).toEqual([]);
    expect(checkSettings("reaction", settings, known)).toEqual([]);
  });

  it("explains every problem", () => {
    const settings = { ...DEFAULT_SETTINGS, patternIds: ["acquired", "nope"], repetitions: 0, foreperiodMinMs: 3000, foreperiodMaxMs: 2000 };
    expect(checkSettings("reaction", settings, known)).toEqual([
      'Unknown pattern "nope".',
      "Trials must be a whole number from 1 to 20.",
      "The shortest wait is longer than the longest.",
    ]);
  });

  it("needs two patterns to recognise and a varied wait to react", () => {
    expect(checkSettings("recognition", { ...DEFAULT_SETTINGS, patternIds: ["acquired"] }, known)).toContain(
      "A recognition test needs at least two patterns to choose between.",
    );
    expect(checkSettings("reaction", { ...DEFAULT_SETTINGS, patternIds: known, foreperiodMinMs: 2000, foreperiodMaxMs: 2500 }, known)).toEqual([
      "Make the waits vary by at least 1000 ms, or the timing becomes predictable.",
    ]);
  });
});

it("session ids hold the day and the seed, nothing about the device", () => {
  expect(newSessionId(255, new Date("2026-12-13T10:00:00Z"))).toBe("S20261213-0000073");
});

describe("parseSession", () => {
  it("accepts a well-formed session", () => {
    const session = makeSession();
    expect(parseSession(JSON.parse(JSON.stringify(session)))).toEqual({ ok: true, session });
  });

  it.each([
    [null, "Not a SIGNAL Lab session."],
    [{ ...makeSession(), schemaVersion: 2 }, "Unsupported session version 2."],
    [{ ...makeSession(), dataSource: "guessed" }, 'dataSource must be "measured" or "synthetic".'],
    [{ ...makeSession(), participantId: "Jane Doe" }, "The participant code is not an anonymous code."],
    [{ ...makeSession(), trials: [{ trialNumber: 1 }] }, "Trial 1: practice must be true or false."],
  ])("refuses bad data with a reason (%#)", (input, error) => {
    expect(parseSession(input)).toEqual({ ok: false, error });
  });
});
