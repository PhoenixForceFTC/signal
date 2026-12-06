import { describe, expect, it } from "vitest";
import type { Pattern } from "../../domain/pattern";
import { PreviewEngine } from "../engine";
import { fakeClock } from "../testing";
import type { PreviewAdapter, Target } from "../types";
import { createControllerAdapter, type RumbleGamepad } from "./controller";
import { createScreenAdapter } from "./screen";
import { createSoundAdapter, FULL_GAIN, type AudioOut } from "./sound";
import { createVibrationAdapter } from "./vibration";

const PATTERN: Pattern = {
  version: 1,
  name: "Test",
  description: "",
  steps: [
    { motor1: 1, motor2: 0.5, durationMs: 100 },
    { motor1: 0, motor2: 0, durationMs: 50 },
    { motor1: 0.4, motor2: 0.4, durationMs: 150 },
  ],
};

/** Runs one adapter inside a real engine with a fake clock and no screen output. */
function run(adapter: PreviewAdapter, target: Target) {
  const time = fakeClock();
  const silentScreen: PreviewAdapter = { output: "screen", play: () => undefined };
  const engine = new PreviewEngine([silentScreen, adapter], time.clock);
  engine.play(PATTERN, target, true);
  return { time, engine };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("controller adapter", () => {
  function fakePad(effects: readonly string[] = ["dual-rumble"]) {
    const calls: string[] = [];
    let pads: RumbleGamepad[] = [];
    let onDisconnect: (index: number) => void = () => undefined;
    const pad: RumbleGamepad = {
      index: 2,
      vibrationActuator: {
        effects,
        playEffect: async (_type, params) => {
          calls.push(`play ${params.duration} ${params.strongMagnitude}/${params.weakMagnitude}`);
          return "complete";
        },
        reset: async () => {
          calls.push("reset");
          return "complete";
        },
      },
    };
    pads = [pad];
    const adapter = createControllerAdapter({
      list: () => pads,
      onDisconnect(listener) {
        onDisconnect = listener;
        return () => (onDisconnect = () => undefined);
      },
    });
    return {
      adapter,
      calls,
      disconnect() {
        pads = [];
        onDisconnect(2);
      },
    };
  }
  const target: Target = { output: "controller", device: "Pad", note: "" };

  it("sends each step as a dual-rumble effect at its time, motor 1 as the strong motor", async () => {
    const pad = fakePad();
    const { time, engine } = run(pad.adapter, target);
    expect(pad.calls).toEqual(["play 100 1/0.5"]);
    expect(engine.getState().delivery).toBe("requested");
    await flush(); // The browser answers.
    expect(engine.getState().delivery).toBe("accepted");
    time.advance(100);
    time.advance(50);
    expect(pad.calls).toEqual(["play 100 1/0.5", "play 50 0/0", "play 150 0.4/0.4"]);
    time.advance(150);
    expect(pad.calls.at(-1)).toBe("reset"); // Stopped at the end.
  });

  it("shortens an effect that starts late, so the next step stays on time", () => {
    const pad = fakePad();
    const { time } = run(pad.adapter, target);
    time.stall(130); // Past the second step's start at 100 ms.
    time.advance(0);
    expect(pad.calls[1]).toBe("play 20 0/0");
  });

  it("resets the controller when stopped", () => {
    const pad = fakePad();
    const { time, engine } = run(pad.adapter, target);
    time.advance(50);
    engine.stop();
    time.advance(500);
    expect(pad.calls).toEqual(["play 100 1/0.5", "reset"]);
  });

  it("stops rumbling and says so when the controller disconnects", () => {
    const pad = fakePad();
    const { time, engine } = run(pad.adapter, target);
    pad.disconnect();
    time.advance(300);
    expect(pad.calls).toEqual(["play 100 1/0.5"]);
    expect(engine.getState()).toMatchObject({ playing: false, delivery: "lost" });
    expect(engine.getState().note).toMatch(/disconnected/);
  });

  it("refuses a controller without dual-rumble", () => {
    const pad = fakePad(["trigger-rumble"]);
    const { engine } = run(pad.adapter, target);
    expect(pad.calls).toEqual([]);
    expect(engine.getState().delivery).toBe("rejected");
  });
});

describe("vibration adapter", () => {
  const target: Target = { output: "vibration", device: "", note: "" };

  it("sends the whole pattern in one call and cancels it with 0 on stop", () => {
    const calls: (number | number[])[] = [];
    const { engine } = run(createVibrationAdapter((p) => (calls.push(p), true)), target);
    expect(calls).toEqual([[100, 50, 150]]);
    expect(engine.getState().delivery).toBe("accepted");
    engine.stop();
    expect(calls.at(-1)).toBe(0);
  });

  it("reports a refusal", () => {
    const { engine } = run(createVibrationAdapter(() => false), target);
    expect(engine.getState().delivery).toBe("rejected");
  });

  it("reports a browser that throws as a refusal", () => {
    const { engine } = run(
      createVibrationAdapter(() => {
        throw new Error("blocked");
      }),
      target,
    );
    expect(engine.getState().delivery).toBe("rejected");
  });
});

describe("sound adapter", () => {
  function fakeAudio(state: AudioContextState = "running") {
    const log: string[] = [];
    let current = 2;
    const param = (name: string) => ({
      value: 0,
      setTargetAtTime: (v: number, t: number) => void log.push(`${name} ${+v.toFixed(3)} @${+t.toFixed(3)}`),
      cancelScheduledValues: (t: number) => void log.push(`${name} cancel @${t}`),
    });
    let voices = 0;
    const audio = {
      get currentTime() {
        return current;
      },
      state,
      destination: {},
      resume: async () => undefined,
      createOscillator() {
        const name = `osc${++voices}`;
        return {
          type: "sine",
          frequency: { value: 0 },
          connect: (gain: unknown) => gain,
          disconnect: () => undefined,
          start: (t: number) => void log.push(`${name} start @${t}`),
          stop: (t: number) => void log.push(`${name} stop @${+t.toFixed(3)}`),
          onended: null,
        };
      },
      createGain() {
        const name = `gain${voices}`;
        return { gain: param(name), connect: (node: unknown) => node, disconnect: () => undefined };
      },
    };
    return { audio: audio as unknown as AudioOut, log, setTime: (t: number) => (current = t) };
  }
  const target: Target = { output: "sound", device: "", note: "" };

  it("schedules each motor's loudness on the audio clock", async () => {
    const { audio, log } = fakeAudio();
    const { engine } = run(createSoundAdapter(() => audio), target);
    expect(log).toContain(`gain1 ${FULL_GAIN} @2`); // Motor 1 at full strength from the start.
    expect(log).toContain("gain1 0 @2.1");
    expect(log).toContain(`gain1 ${+(0.4 * FULL_GAIN).toFixed(3)} @2.15`);
    expect(log).toContain("gain1 0 @2.3");
    expect(log).toContain(`gain2 ${FULL_GAIN / 2} @2`);
    expect(log).toContain("osc1 start @2");
    await flush();
    expect(engine.getState().delivery).toBe("accepted");
  });

  it("fades out quickly and stops the tones when stopped", () => {
    const { audio, log, setTime } = fakeAudio();
    const { engine } = run(createSoundAdapter(() => audio), target);
    setTime(2.05);
    engine.stop();
    expect(log).toContain("gain1 cancel @2.05");
    expect(log).toContain("osc2 stop @2.1");
  });

  it("reports sound the browser keeps paused", async () => {
    const { audio } = fakeAudio("suspended");
    const { engine } = run(createSoundAdapter(() => audio), target);
    await flush();
    expect(engine.getState().delivery).toBe("rejected");
  });
});

describe("screen adapter", () => {
  it("moves the playhead every frame and stops asking for frames when stopped", () => {
    const time = fakeClock();
    const pending = new Map<number, () => void>();
    let next = 0;
    const screen = createScreenAdapter({
      request: (callback) => (pending.set(++next, callback), next),
      cancel: (id) => void pending.delete(id),
    });
    const engine = new PreviewEngine([screen], time.clock);
    engine.play(PATTERN, { output: "screen", device: "", note: "" }, true);
    expect(engine.getState()).toMatchObject({ elapsedMs: 0, delivery: "accepted" });

    time.stall(40);
    const frame = () => {
      const [id, callback] = [...pending][0] ?? [];
      if (id !== undefined) pending.delete(id);
      callback?.();
    };
    frame();
    expect(engine.getState().elapsedMs).toBe(40);
    engine.stop();
    expect(pending.size).toBe(0);
  });
});
