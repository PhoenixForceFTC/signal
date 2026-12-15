import { describe, expect, it } from "vitest";
import { linear, niceTicks } from "./scale";

describe("niceTicks", () => {
  it("covers the data with round steps", () => {
    expect(niceTicks(1201, 1367)).toEqual([1200, 1250, 1300, 1350, 1400]);
    expect(niceTicks(0.11, 0.39)).toEqual([0.1, 0.2, 0.3, 0.4]);
    expect(niceTicks(378, 502)).toEqual([350, 400, 450, 500, 550]);
  });

  it("handles a single value and bad input", () => {
    const ticks = niceTicks(400, 400);
    expect(ticks[0]).toBeLessThanOrEqual(400);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(400);
    expect(niceTicks(Number.NaN, 3)).toEqual([]);
  });
});

describe("linear", () => {
  it("maps the domain onto the range", () => {
    const x = linear([0, 100], [10, 210]);
    expect(x(0)).toBe(10);
    expect(x(50)).toBe(110);
    expect(x(100)).toBe(210);
  });
});
