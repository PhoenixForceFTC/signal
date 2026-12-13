import { useCallback, useEffect, useRef, useState } from "react";
import type { Pattern } from "../domain/pattern";
import type { VocabularyEntry } from "../domain/vocabulary";
import type { PreviewEngine } from "../preview/engine";
import type { Target } from "../preview/types";
import type { PlannedTrial } from "./plan";
import type { Delivery, InputMethod, Settings, TestKind, Trial, TrialStatus } from "./session";

interface Props {
  kind: TestKind;
  plan: readonly PlannedTrial[];
  settings: Settings;
  engine: PreviewEngine;
  target: Target;
  /** The patterns that may be presented, in the order offered as answers. */
  choices: readonly VocabularyEntry[];
  onDone: (trials: Trial[], aborted: boolean) => void;
}

type Phase =
  | { readonly name: "ready" }
  | { readonly name: "waiting"; readonly since: number } // Reaction: the random wait before dispatch.
  | { readonly name: "responding"; readonly dispatchedAt: number }
  | { readonly name: "feedback"; readonly trial: Trial }; // Practice only: shows the right answer.

/**
 * Runs one session's trials. The pattern presented is never shown during a trial: no name, no
 * waveform, no playhead. Response time is measured from the moment Lab asks the browser to play
 * (software dispatch), using the input event's own timestamp where the browser gives one.
 */
export function TrialRunner({ kind, plan, settings, engine, target, choices, onDone }: Props) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>({ name: "ready" });
  const results = useRef<Trial[]>([]);
  const timer = useRef<number | null>(null);
  const planned = plan[index];

  const clearTimer = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };

  const delivery = useCallback((): Delivery => {
    const state = engine.getState().delivery;
    if (state === "accepted" || state === "rejected" || state === "requested") return state;
    return state === "lost" ? "rejected" : "unknown";
  }, [engine]);

  const next = useCallback(() => {
    clearTimer();
    if (index + 1 >= plan.length) {
      onDone(results.current, false);
      return;
    }
    setIndex(index + 1);
    setPhase({ name: "ready" });
  }, [index, plan.length, onDone]);

  const record = useCallback(
    (status: TrialStatus, response: string | null, responseTimeMs: number | null, input: InputMethod) => {
      if (!planned) return;
      clearTimer();
      engine.stop();
      const trial: Trial = {
        trialNumber: planned.trialNumber,
        practice: planned.practice,
        patternId: planned.patternId,
        foreperiodMs: planned.foreperiodMs,
        response,
        correct: kind === "recognition" ? (status === "ok" || status === "timeout" ? response === planned.patternId : null) : null,
        responseTimeMs: responseTimeMs === null ? null : Math.round(responseTimeMs * 10) / 10,
        status,
        input,
        delivery: status === "early" ? "unknown" : delivery(),
      };
      results.current = [...results.current, trial];
      if (kind === "recognition" && planned.practice) setPhase({ name: "feedback", trial });
      else next();
    },
    [planned, kind, engine, delivery, next],
  );

  const dispatch = useCallback(() => {
    if (!planned) return;
    const toPlay: Pattern | undefined = choices.find((entry) => entry.id === planned.patternId)?.pattern;
    if (!toPlay) return;
    const dispatchedAt = performance.now();
    // Lab only plays inside a session the researcher started with a click, so playing after the
    // random wait is intended. The engine's own rule would otherwise mute delayed playback.
    engine.play(toPlay, target, true);
    setPhase({ name: "responding", dispatchedAt });
    timer.current = window.setTimeout(() => record("timeout", null, null, "none"), settings.timeoutMs);
  }, [planned, choices, engine, target, settings.timeoutMs, record]);

  const start = () => {
    if (!planned) return;
    if (kind === "recognition") {
      dispatch();
      return;
    }
    setPhase({ name: "waiting", since: performance.now() });
    timer.current = window.setTimeout(dispatch, planned.foreperiodMs ?? 0);
  };

  /** A press: a reaction, an early press, or nothing, depending on the phase. */
  const press = useCallback(
    (at: number, input: InputMethod) => {
      if (kind !== "reaction") return;
      if (phase.name === "waiting") record("early", "pressed", null, input);
      else if (phase.name === "responding") record("ok", "pressed", at - phase.dispatchedAt, input);
    },
    [kind, phase, record],
  );

  const answer = (response: string, at: number, input: InputMethod) => {
    if (phase.name === "responding") record("ok", response, at - phase.dispatchedAt, input);
  };

  // Keyboard: Space for reactions; 1 to 9 for answers, 0 for "Not sure".
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (kind === "reaction" && event.key === " " && (phase.name === "waiting" || phase.name === "responding")) {
        event.preventDefault();
        press(event.timeStamp, "keyboard");
      } else if (kind === "recognition" && phase.name === "responding" && /^[0-9]$/.test(event.key)) {
        const choice = event.key === "0" ? "unsure" : choices[Number(event.key) - 1]?.id;
        if (choice) record("ok", choice, event.timeStamp - phase.dispatchedAt, "keyboard");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [kind, phase, press, record, choices]);

  // Gamepad: any button, for reactions. Polled once per frame, so times are about 16 ms coarse.
  useEffect(() => {
    if (kind !== "reaction" || (phase.name !== "waiting" && phase.name !== "responding")) return;
    const held = new Set<string>();
    const pads = () => navigator.getGamepads?.() ?? [];
    for (const pad of pads()) pad?.buttons.forEach((button, b) => button.pressed && held.add(`${pad.index}:${b}`));
    let frame = 0;
    const poll = () => {
      for (const pad of pads()) {
        if (!pad) continue;
        for (const [b, button] of pad.buttons.entries()) {
          const key = `${pad.index}:${b}`;
          if (button.pressed && !held.has(key)) {
            press(performance.now(), "gamepad");
            return;
          }
          if (!button.pressed) held.delete(key);
        }
      }
      frame = requestAnimationFrame(poll);
    };
    frame = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(frame);
  }, [kind, phase, press]);

  useEffect(
    () => () => {
      clearTimer();
      engine.stop();
    },
    [engine],
  );

  if (!planned) return null;
  const testNumber = planned.practice ? null : plan.filter((trial) => !trial.practice && trial.trialNumber <= planned.trialNumber).length;
  const testTotal = plan.filter((trial) => !trial.practice).length;

  return (
    <section className="lab-run" aria-live="polite">
      <p className="lab-progress">
        {planned.practice ? <b>Practice</b> : <b>Trial {testNumber} of {testTotal}</b>}
        <button type="button" className="quiet" onClick={() => { clearTimer(); engine.stop(); onDone(results.current, true); }}>
          Stop session
        </button>
      </p>

      {phase.name === "ready" && (
        <button type="button" className="primary lab-big" onClick={start} autoFocus>
          {kind === "recognition" ? "Play the next pattern" : "Start trial"}
        </button>
      )}

      {kind === "reaction" && (phase.name === "waiting" || phase.name === "responding") && (
        <button
          type="button"
          className="lab-big lab-press"
          onPointerDown={(event) => press(event.timeStamp, "pointer")}
        >
          Press Space, any controller button, or here as soon as you feel it
        </button>
      )}

      {kind === "recognition" && phase.name === "responding" && (
        <div className="lab-choices" role="group" aria-label="What did that pattern mean?">
          <p>What did that pattern mean?</p>
          {choices.map((entry, i) => (
            <button key={entry.id} type="button" onPointerDown={(event) => answer(entry.id, event.timeStamp, "pointer")}>
              <span className="mono">{i + 1}</span> {entry.meaning}
            </button>
          ))}
          <button type="button" className="quiet" onPointerDown={(event) => answer("unsure", event.timeStamp, "pointer")}>
            <span className="mono">0</span> Not sure
          </button>
        </div>
      )}

      {phase.name === "feedback" && (
        <div className="lab-feedback">
          <p>
            {phase.trial.correct ? "Correct." : "Not quite."} That was{" "}
            <b>{choices.find((entry) => entry.id === phase.trial.patternId)?.meaning}</b>.
          </p>
          <button type="button" className="primary" onClick={next} autoFocus>
            Next
          </button>
        </div>
      )}
    </section>
  );
}
