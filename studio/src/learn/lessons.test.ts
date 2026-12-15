import { describe, expect, it } from "vitest";
import {
  editActions,
  LEARN_PATTERN,
  learnReducer,
  lessonNumber,
  loadLearnProgress,
  NOT_RUNNING,
  saveLearnProgress,
  visibleLesson,
  type LearnEvent,
  type LearnState,
} from "./lessons";

const run = (...events: LearnEvent[]): LearnState => events.reduce(learnReducer, NOT_RUNNING);
const did = (action: Extract<LearnEvent, { type: "did" }>["action"]): LearnEvent => ({ type: "did", action });

describe("learnReducer", () => {
  it("starts at the intro and walks through every lesson by doing it", () => {
    const state = run(
      { type: "start" },
      { type: "next" },
      did("opened-pattern"),
      did("changed-strength"),
      did("changed-duration"),
      did("opened-spatial"),
      did("started-playback"),
      did("exported"),
    );
    expect(state.lesson).toBe("done");
    expect(state.completed).toEqual(["choose", "strength", "duration", "channels", "preview", "export"]);
  });

  it("ignores actions meant for another lesson", () => {
    const state = run({ type: "start" }, { type: "next" }, did("changed-duration"));
    expect(state.lesson).toBe("choose");
    expect(state.completed).toEqual([]);
  });

  it("skips without counting the lesson as done, and goes back", () => {
    const skipped = run({ type: "start" }, { type: "next" }, { type: "next" });
    expect(skipped).toEqual({ lesson: "strength", completed: [] });
    expect(learnReducer(skipped, { type: "back" }).lesson).toBe("choose");
    expect(run({ type: "start" }, { type: "back" }).lesson).toBe("intro");
  });

  it("can be left at any time and started again from the beginning", () => {
    const left = run({ type: "start" }, { type: "next" }, did("opened-pattern"), { type: "exit" });
    expect(left).toEqual(NOT_RUNNING);
    expect(learnReducer(left, did("changed-strength"))).toEqual(NOT_RUNNING);
    expect(learnReducer(left, { type: "start" })).toEqual({ lesson: "intro", completed: [] });
  });

  it("stays at the end", () => {
    const end = run({ type: "start" }, ...Array.from({ length: 10 }, (): LearnEvent => ({ type: "next" })));
    expect(end.lesson).toBe("done");
  });
});

describe("visibleLesson", () => {
  const pressedPlay = run({ type: "start" }, { type: "next" }, { type: "next" }, { type: "next" }, { type: "next" }, { type: "next" }, did("started-playback"));

  it("keeps showing the preview until the pattern has finished playing", () => {
    expect(pressedPlay.lesson).toBe("export");
    expect(visibleLesson(pressedPlay, true)).toBe("preview");
    expect(visibleLesson(pressedPlay, false)).toBe("export");
  });

  it("does not hold back a skipped preview", () => {
    const skipped = run({ type: "start" }, ...Array.from({ length: 6 }, (): LearnEvent => ({ type: "next" })));
    expect(visibleLesson(skipped, true)).toBe("export");
  });
});

describe("lessonNumber", () => {
  it("counts only the hands-on lessons", () => {
    expect(lessonNumber("choose")).toEqual({ number: 1, count: 6 });
    expect(lessonNumber("export")).toEqual({ number: 6, count: 6 });
  });
});

describe("Learn progress storage", () => {
  const memory = () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    } as Storage;
    return () => storage;
  };

  it("is a first visit when nothing is stored", () => {
    expect(loadLearnProgress(memory())).toEqual({ completed: false, invited: false });
  });

  it("remembers completion", () => {
    const storage = memory();
    saveLearnProgress(storage, { completed: true, invited: true });
    expect(loadLearnProgress(storage)).toEqual({ completed: true, invited: true });
  });

  it("treats corrupt or blocked storage as a first visit", () => {
    const corrupt = memory();
    corrupt().setItem("signal.learn.v1", "{not json");
    expect(loadLearnProgress(corrupt)).toEqual({ completed: false, invited: false });
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(loadLearnProgress(blocked)).toEqual({ completed: false, invited: false });
    expect(() => saveLearnProgress(blocked, { completed: true, invited: true })).not.toThrow();
  });
});

describe("editActions", () => {
  const soft = { motor1: 0.3, motor2: 0.3, durationMs: 70 };
  const firm = { motor1: 1, motor2: 1, durationMs: 180 };
  const steps = [soft, firm];

  it("names strength and duration changes", () => {
    expect(editActions(steps, [soft, { ...firm, motor1: 0.8, motor2: 0.8 }])).toEqual(["changed-strength"]);
    expect(editActions(steps, [{ ...soft, durationMs: 120 }, firm])).toEqual(["changed-duration"]);
  });

  it("ignores adding, removing and untouched steps", () => {
    expect(editActions(steps, steps)).toEqual([]);
    expect(editActions(steps, [...steps, firm])).toEqual([]);
    expect(editActions(steps, [...steps])).toEqual([]);
  });
});

describe("LEARN_PATTERN", () => {
  it("is the Object acquired preset, so Learn's FTC example matches what is built", () => {
    expect(LEARN_PATTERN.name).toBe("Object acquired");
  });
});
