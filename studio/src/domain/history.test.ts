import { describe, expect, it } from "vitest";
import { createHistory, discardMerge, HISTORY_LIMIT, record, redo, undo } from "./history";

describe("history", () => {
  it("undoes and redoes in order", () => {
    let history = record(record(createHistory("a"), "b"), "c");
    history = undo(history);
    expect(history.present).toBe("b");
    history = undo(history);
    expect(history.present).toBe("a");
    history = redo(history);
    expect(history.present).toBe("b");
  });

  it("does nothing at either end", () => {
    const history = createHistory("a");
    expect(undo(history)).toBe(history);
    expect(redo(history)).toBe(history);
  });

  it("forgets the redo trail after a new change", () => {
    const history = record(undo(record(createHistory("a"), "b")), "c");
    expect(history.future).toEqual([]);
    expect(undo(history).present).toBe("a");
  });

  it("merges changes that share a key, such as one drag", () => {
    let history = createHistory(0);
    for (const value of [10, 20, 30]) history = record(history, value, "drag-1");
    expect(history.present).toBe(30);
    expect(undo(history).present).toBe(0);
  });

  it("keeps separate drags separate", () => {
    const history = record(record(createHistory(0), 10, "drag-1"), 20, "drag-2");
    expect(undo(history).present).toBe(10);
  });

  it("does not merge into a change made before an undo", () => {
    let history = record(record(createHistory(0), 10, "name"), 20, "other");
    history = record(undo(history), 15, "name");
    expect(undo(history).present).toBe(10);
  });

  it("ignores a change to the same value", () => {
    const history = record(createHistory("a"), "b");
    expect(record(history, "b")).toBe(history);
  });

  it(`keeps at most ${HISTORY_LIMIT} undo steps`, () => {
    let history = createHistory(0);
    for (let value = 1; value <= HISTORY_LIMIT + 20; value += 1) history = record(history, value);
    expect(history.past).toHaveLength(HISTORY_LIMIT);
    expect(history.past[0]).toBe(20);
  });
});

describe("discardMerge", () => {
  it("takes back a merged drag as if it never happened", () => {
    let history = record(createHistory("a"), "b");
    history = record(history, "c", "drag-1");
    history = record(history, "d", "drag-1");
    const discarded = discardMerge(history, "drag-1");
    expect(discarded.present).toBe("b");
    expect(discarded.past).toEqual(["a"]);
    expect(undo(discarded).present).toBe("a");
  });

  it("does nothing when another change came last", () => {
    const history = record(record(createHistory("a"), "b", "drag-1"), "c", "typing");
    expect(discardMerge(history, "drag-1")).toBe(history);
  });

  it("does nothing when the drag never changed anything", () => {
    const history = record(createHistory("a"), "b");
    expect(discardMerge(history, "drag-2")).toBe(history);
  });
});
