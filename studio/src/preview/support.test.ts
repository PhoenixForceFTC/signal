import { describe, expect, it } from "vitest";
import { PREVIEW_SUPPORT, ROBOT_SUPPORT } from "./support";

describe("hardware support list", () => {
  it("claims no physical verification, because none has been done yet", () => {
    // When a real hardware test passes, update this test together with the list and docs/hardware.md.
    expect([...PREVIEW_SUPPORT, ...ROBOT_SUPPORT].filter((row) => row.evidence === "physical")).toEqual([]);
  });

  it("says why for every row", () => {
    for (const row of [...PREVIEW_SUPPORT, ...ROBOT_SUPPORT]) expect(row.evidenceNote.length).toBeGreaterThan(0);
  });
});
