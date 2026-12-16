import { describe, expect, it } from "vitest";
import { patternSlug, presetBySlug, readHandoff, studioHref } from "./handoff";
import { BLANK, PRESETS } from "./presets";

describe("handoff", () => {
  it("gives every preset a unique slug that finds it again", () => {
    const slugs = PRESETS.map((pattern) => patternSlug(pattern.name));
    expect(new Set(slugs).size).toBe(PRESETS.length);
    for (const pattern of PRESETS) expect(presetBySlug(patternSlug(pattern.name))).toBe(pattern);
  });

  it("writes slugs in lower case with hyphens", () => {
    expect(patternSlug("Object acquired")).toBe("object-acquired");
    expect(patternSlug("  Mechanism   jammed! ")).toBe("mechanism-jammed");
  });

  it("reads a preset and an export target", () => {
    const handoff = readHandoff("?pattern=shooter-ready&export=core");
    expect(handoff.pattern?.name).toBe("Shooter ready");
    expect(handoff.target).toBe("core");
  });

  it("ignores anything it does not know", () => {
    expect(readHandoff("")).toEqual({ pattern: null, target: null });
    expect(readHandoff("?pattern=nope&export=python")).toEqual({ pattern: null, target: null });
    expect(readHandoff("?pattern=%3Cscript%3E")).toEqual({ pattern: null, target: null });
  });

  it("builds Studio addresses that read back the same", () => {
    const pattern = PRESETS[6];
    const href = studioHref("../studio/", { pattern, target: "core" });
    expect(href).toBe("../studio/?pattern=object-acquired&export=core");
    const back = readHandoff(href.slice(href.indexOf("?")));
    expect(back.pattern).toBe(pattern);
    expect(back.target).toBe("core");
  });

  it("leaves out defaults, unknown patterns, and adds #learn last", () => {
    expect(studioHref("./studio/")).toBe("./studio/");
    expect(studioHref("./studio/", { target: "sdk" })).toBe("./studio/");
    expect(studioHref("./studio/", { pattern: BLANK })).toBe("./studio/");
    expect(studioHref("./studio/", { learn: true })).toBe("./studio/#learn");
    expect(studioHref("./studio/", { target: "core", learn: true })).toBe("./studio/?export=core#learn");
  });
});
