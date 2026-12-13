import { expect, it } from "vitest";
import { csvCell, parseCsv, toCsv } from "./csv";
import { sessionsFromJson, sessionsToCsv, sessionsToJson, TRIAL_COLUMNS } from "./exports";
import { makeSession } from "./testing";

it("quotes what needs quoting and nothing else", () => {
  expect(csvCell("plain")).toBe("plain");
  expect(csvCell('say "hi", twice')).toBe('"say ""hi"", twice"');
  expect(csvCell("two\nlines")).toBe('"two\nlines"');
  expect(csvCell(12.5)).toBe("12.5");
  expect(csvCell(-3)).toBe("-3");
  expect(csvCell(Number.NaN)).toBe("");
  expect(csvCell(null)).toBe("");
  expect(csvCell(false)).toBe("false");
});

it("stops spreadsheets from running text as a formula", () => {
  expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
  expect(csvCell("+1")).toBe("'+1");
  expect(csvCell("-felt weak")).toBe("'-felt weak");
  expect(csvCell("@me")).toBe("'@me");
});

it("reads back what it writes, including quotes, commas and line breaks", () => {
  const rows = [
    ["a", "b, c", 'd "e"', "f\r\ng"],
    ["1", "", "3", "4"],
  ];
  const text = toCsv(["w", "x", "y", "z"], rows);
  expect(parseCsv(text)).toEqual([["w", "x", "y", "z"], ...rows]);
});

it("skips blank lines and a byte order mark", () => {
  expect(parseCsv("\uFEFFa,b\n\n1,2\n")).toEqual([
    ["a", "b"],
    ["1", "2"],
  ]);
});

it("exports one row per trial with the session's fields", () => {
  const csv = sessionsToCsv([makeSession()]);
  const [header, row] = parseCsv(csv);
  expect(header).toEqual([...TRIAL_COLUMNS]);
  expect(row).toEqual([
    "measured",
    "S20261213-test",
    "recognition",
    "P01",
    "A",
    "Sony DualShock 4",
    "controller",
    "1",
    "2026-12-13T10:00:00.000Z",
    "1",
    "false",
    "acquired",
    "",
    "acquired",
    "true",
    "900",
    "ok",
    "keyboard",
    "accepted",
  ]);
});

it("round-trips sessions through JSON and reports bad ones", () => {
  const session = makeSession();
  expect(sessionsFromJson(sessionsToJson([session]))).toEqual({ sessions: [session], problems: [] });
  expect(sessionsFromJson(JSON.stringify(session)).sessions).toEqual([session]);
  const mixed = JSON.stringify({ sessions: [session, { schema: "nope" }] });
  expect(sessionsFromJson(mixed)).toEqual({ sessions: [session], problems: ["Session 2: Not a SIGNAL Lab session."] });
  expect(sessionsFromJson("{oops")).toEqual({ sessions: [], problems: ["This file is not valid JSON."] });
});
