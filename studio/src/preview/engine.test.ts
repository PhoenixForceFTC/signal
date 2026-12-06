import { describe, expect, it } from "vitest";
import type { Pattern } from "../domain/pattern";
import { PreviewEngine, stopWhenPageInactive } from "./engine";
import { fakeClock } from "./testing";
import type { AdapterContext, OutputId, PreviewAdapter, Target } from "./types";

const PATTERN: Pattern = {
  version: 1,
  name: "Test",
  description: "",
  steps: [
    { motor1: 1, motor2: 1, durationMs: 100 },
    { motor1: 0, motor2: 0, durationMs: 50 },
    { motor1: 0.5, motor2: 0.5, durationMs: 150 },
  ],
};
const STARTS = [0, 100, 150];
const TOTAL = 300;

/** An adapter that schedules one task per step and logs what happens, with times. */
function recorder(output: OutputId, now: () => number) {
  const log: string[] = [];
  const contexts: AdapterContext[] = [];
  const adapter: PreviewAdapter = {
    output,
    play(pattern, context) {
      contexts.push(context);
      log.push(`start@${now()}`);
      pattern.steps.forEach((_, i) => context.schedule(STARTS[i] ?? 0, () => log.push(`step${i}@${now()}`)));
      context.signal.addEventListener("abort", () => log.push(`stop@${now()}`));
    },
  };
  return { adapter, log, contexts };
}

function setup(startMs = 0) {
  const time = fakeClock(startMs);
  const screen = recorder("screen", time.clock.now);
  const controller = recorder("controller", time.clock.now);
  const sound = recorder("sound", time.clock.now);
  const engine = new PreviewEngine([screen.adapter, controller.adapter, sound.adapter], time.clock);
  return { time, engine, screen, controller, sound };
}

const CONTROLLER: Target = { output: "controller", device: "Pad", note: "" };

describe("playback scheduling", () => {
  it("runs each step at its start time, measured from when Play was pressed", () => {
    const { time, engine, controller } = setup(1000);
    engine.play(PATTERN, CONTROLLER, true);
    time.advance(TOTAL);
    expect(controller.log).toEqual(["start@1000", "step0@1000", "step1@1100", "step2@1150", "stop@1300"]);
  });

  it("always runs the screen beside the chosen output", () => {
    const { time, engine, screen, controller, sound } = setup();
    engine.play(PATTERN, CONTROLLER, true);
    time.advance(TOTAL);
    expect(screen.log.at(0)).toBe("start@0");
    expect(controller.log.at(0)).toBe("start@0");
    expect(sound.log).toEqual([]);
  });

  it("does not let a late timer push later steps back", () => {
    const { time, engine, controller } = setup();
    engine.play(PATTERN, CONTROLLER, true);
    time.stall(120); // The page was busy past the second step.
    time.advance(TOTAL);
    // The overdue step runs as soon as possible; the next one keeps its own time.
    expect(controller.log).toEqual(["start@0", "step0@0", "step1@120", "step2@150", "stop@300"]);
  });

  it("ends by itself at the end of the pattern", () => {
    const { time, engine } = setup();
    engine.play(PATTERN, CONTROLLER, true);
    expect(engine.getState()).toMatchObject({ playing: true, elapsedMs: 0 });
    time.advance(TOTAL - 1);
    expect(engine.getState().playing).toBe(true);
    time.advance(1);
    expect(engine.getState()).toMatchObject({ playing: false, elapsedMs: null });
    expect(time.pending()).toBe(0);
  });
});

describe("cancellation", () => {
  it("stops every output and clears every pending task at once", () => {
    const { time, engine, screen, controller } = setup();
    engine.play(PATTERN, CONTROLLER, true);
    time.advance(110);
    engine.stop();
    expect(time.pending()).toBe(0);
    time.advance(1000);
    expect(controller.log).toEqual(["start@0", "step0@0", "step1@100", "stop@110"]);
    expect(screen.log.at(-1)).toBe("stop@110");
    expect(engine.getState().playing).toBe(false);
  });

  it("can be stopped any number of times", () => {
    const { engine } = setup();
    engine.stop();
    engine.play(PATTERN, CONTROLLER, true);
    engine.stop();
    engine.stop();
    expect(engine.getState().playing).toBe(false);
  });

  it("never overlaps: a new Play stops the one before", () => {
    const { time, engine, controller } = setup();
    engine.play(PATTERN, CONTROLLER, true);
    time.advance(120);
    engine.play(PATTERN, CONTROLLER, true);
    time.advance(TOTAL);
    expect(controller.log).toEqual([
      "start@0", "step0@0", "step1@100",
      "stop@120", "start@120", "step0@120", "step1@220", "step2@270", "stop@420",
    ]);
  });

  it("ignores reports from a playback that has ended", () => {
    const { engine, controller } = setup();
    engine.play(PATTERN, CONTROLLER, true);
    const old = controller.contexts[0];
    engine.stop();
    engine.play(PATTERN, CONTROLLER, true);
    old?.report("rejected", "Late failure");
    old?.showPlayhead(200);
    expect(engine.getState()).toMatchObject({ delivery: "idle", note: "", elapsedMs: 0 });
  });

  it("stops only the lost output when a device disconnects", () => {
    const { time, engine, screen, controller } = setup();
    engine.play(PATTERN, CONTROLLER, true);
    time.advance(120);
    controller.contexts[0]?.report("lost", "Gone.");
    time.advance(TOTAL);
    expect(controller.log.at(-1)).toBe("stop@120");
    expect(screen.log.at(-1)).toBe("stop@300");
    expect(engine.getState()).toMatchObject({ delivery: "lost", note: "Gone." });
  });
});

describe("user activation", () => {
  it("plays only on screen without a click or key press", () => {
    const { time, engine, controller } = setup();
    engine.play(PATTERN, CONTROLLER, false);
    time.advance(TOTAL);
    expect(controller.log).toEqual([]);
    expect(engine.getState().target?.output).toBe("screen");
    expect(engine.getState().note).toMatch(/Press Play/);
  });
});

describe("reports", () => {
  it("takes delivery only from the chosen output", () => {
    const { engine, screen, controller } = setup();
    engine.play(PATTERN, CONTROLLER, true);
    screen.contexts[0]?.report("accepted");
    expect(engine.getState().delivery).toBe("idle");
    controller.contexts[0]?.report("accepted");
    expect(engine.getState().delivery).toBe("accepted");
  });

  it("turns an adapter that throws into a refusal, and keeps the screen running", () => {
    const time = fakeClock();
    const screen = recorder("screen", time.clock.now);
    const broken: PreviewAdapter = { output: "vibration", play: () => { throw new Error("boom"); } };
    const engine = new PreviewEngine([screen.adapter, broken], time.clock);
    engine.play(PATTERN, { output: "vibration", device: "", note: "" }, true);
    expect(engine.getState()).toMatchObject({ playing: true, delivery: "rejected" });
    time.advance(TOTAL);
    expect(screen.log.at(-1)).toBe("stop@300");
  });

  it("clamps the playhead to the pattern", () => {
    const { engine, screen } = setup();
    engine.play(PATTERN, CONTROLLER, true);
    screen.contexts[0]?.showPlayhead(5000);
    expect(engine.getState().elapsedMs).toBe(TOTAL);
  });

  it("remembers only physical outputs as felt, per device", () => {
    const { time, engine } = setup();
    engine.play(PATTERN, { output: "sound", device: "", note: "" }, true);
    time.advance(TOTAL);
    engine.confirmFelt(true);
    expect(engine.getState().felt).toEqual({});
    engine.play(PATTERN, CONTROLLER, true);
    time.advance(TOTAL);
    engine.confirmFelt(false);
    expect(engine.getState().felt).toEqual({ "controller|Pad": false });
  });

  it("forgets the last playback on reset, but keeps answers about feel", () => {
    const { time, engine } = setup();
    engine.play(PATTERN, CONTROLLER, true);
    time.advance(TOTAL);
    engine.confirmFelt(true);
    engine.reset();
    expect(engine.getState()).toMatchObject({ target: null, delivery: "idle", note: "", felt: { "controller|Pad": true } });
  });

  it("notifies subscribers and lets them unsubscribe", () => {
    const { engine } = setup();
    let calls = 0;
    const unsubscribe = engine.subscribe(() => calls++);
    engine.play(PATTERN, CONTROLLER, true);
    const seen = calls;
    unsubscribe();
    engine.stop();
    expect(seen).toBeGreaterThan(0);
    expect(calls).toBe(seen);
  });
});

describe("stopWhenPageInactive", () => {
  function page() {
    const doc = Object.assign(new EventTarget(), { hidden: false });
    return { doc, win: new EventTarget() };
  }

  it("stops when the tab is hidden or the page is left, not when it becomes visible", () => {
    const { doc, win } = page();
    let stops = 0;
    const undo = stopWhenPageInactive(() => stops++, doc, win);
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(stops).toBe(0);
    doc.hidden = true;
    doc.dispatchEvent(new Event("visibilitychange"));
    win.dispatchEvent(new Event("pagehide"));
    expect(stops).toBe(2);
    undo();
    win.dispatchEvent(new Event("pagehide"));
    expect(stops).toBe(2);
  });
});
