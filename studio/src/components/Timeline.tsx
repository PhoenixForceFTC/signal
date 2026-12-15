import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { totalDurationMs, type Pattern, type Step } from "../domain/pattern";
import { NEW_PAUSE, NEW_PULSE } from "../domain/presets";
import {
  dropTarget,
  powerFromPosition,
  stepKind,
  stepStarts,
  tickIntervalMs,
  toDuration,
  viewDurationMs,
} from "../domain/timeline";
import { duplicateStep, insertStep, moveStep, removeStep, updateStep } from "../domain/transform";
import type { Cue } from "../App";

type Lane = "both" | "motor1" | "motor2";

interface Props {
  pattern: Pattern;
  /** The same steps after overall intensity and speed: what export and playback use. */
  played: Pattern;
  /** One "strength" lane when true, a lane per motor when false. */
  linked: boolean;
  selected: number;
  /** The step playing now, or -1. */
  activeStep: number;
  /** Playhead position in this pattern's time, or null when stopped. */
  playheadMs: number | null;
  /** Time since playback started, in the played pattern's time, for the playhead's label. */
  elapsedMs: number | null;
  snapMs: number;
  onSelect: (index: number) => void;
  /** Changes with the same merge key are undone together. */
  onChange: (next: Pattern, mergeKey?: string) => void;
  /** A drag was cancelled with Escape: take back everything sent under this merge key. */
  onCancel: (mergeKey: string) => void;
  /** Enter on a step: move focus to the typed fields for exact values. */
  onEditValues: () => void;
  /** The last discrete change, briefly highlighted. Never changes what is drawn, only its tint. */
  cue: Cue;
}

const LANES: Record<"linked" | "separate", { lane: Lane; title: string; short: string; detail: string; key: string }[]> = {
  linked: [{ lane: "both", title: "Strength", short: "%", detail: "Both motors", key: "" }],
  separate: [
    { lane: "motor1", title: "Motor 1", short: "M1", detail: "Left, heavy", key: "1" },
    { lane: "motor2", title: "Motor 2", short: "M2", detail: "Right, light", key: "2" },
  ],
};

/** Pixels a press must travel before it counts as a drag rather than a click. */
const DRAG_THRESHOLD_PX = 5;
/** Rumble motors take time to spin up. Pulses shorter than this may blur or not be felt. */
const SHORT_PULSE_MS = 50;
/** The snap grid is drawn only when its lines would be at least this far apart. */
const MIN_SNAP_GRID_PX = 6;

type DragKind = "duration" | "power" | "move";

/** What a drag in progress is changing, so its value can be shown beside the pointer. */
interface Readout {
  readonly index: number;
  readonly kind: "duration" | "power";
  readonly lane: Lane;
}

const percentText = (power: number) => `${Math.round(power * 100)}%`;

/**
 * The pattern as the FTC SDK will play it: a row of discrete steps, each holding a constant power
 * for a whole number of milliseconds. Width is time, height is power. Nothing is smoothed or
 * interpolated, because the SDK cannot ramp within a step. Pauses are hatched, so silence is
 * never mistaken for an empty or unloaded step.
 *
 * Every value drawn here is read from `pattern` on each render, including the live values
 * shown during a drag, so what is on screen is always what is in the data.
 */
export function Timeline(props: Props) {
  const { pattern, played, linked, selected, activeStep, playheadMs, elapsedMs, snapMs, onSelect, onChange, onCancel } = props;
  const plotRef = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  // Holding the scale still while dragging stops the timeline from rescaling under the pointer.
  const [frozenViewMs, setFrozenViewMs] = useState<number | null>(null);
  const [dragging, setDragging] = useState<DragKind | null>(null);
  // While a step is dragged sideways: where it would land. Applied only on release.
  const [drop, setDrop] = useState<{ from: number; index: number; markerMs: number } | null>(null);
  const [readout, setReadout] = useState<Readout | null>(null);
  // Pixels between snap lines while a duration is dragged, or null when none are drawn.
  const [snapPx, setSnapPx] = useState<number | null>(null);
  // Which motor ↑ and ↓ change when the motors are shown separately.
  const [keyLane, setKeyLane] = useState<Lane>("both");
  // Read out by screen readers after a keyboard change. Alternates a trailing space so a
  // repeated message is still announced.
  const [announcement, setAnnouncement] = useState("");

  const totalMs = totalDurationMs(pattern);
  const viewMs = frozenViewMs ?? viewDurationMs(totalMs);
  const starts = stepStarts(pattern);
  const percent = (ms: number) => `${(ms / viewMs) * 100}%`;
  const interval = tickIntervalMs(viewMs);
  const ticks = Array.from({ length: Math.floor(viewMs / interval) + 1 }, (_, i) => i * interval);
  const lanes = LANES[linked ? "linked" : "separate"];
  const powerSnap = snapMs > 1 ? 5 : 1;
  const arrowLane: Lane = linked ? "both" : keyLane;
  // Alternating names restart the CSS animation for each new cue on the same element.
  const cuePhase = props.cue.n % 2 === 0 ? "a" : "b";

  // Keyboard selection moves focus with it, but only if focus is already in the timeline.
  useEffect(() => {
    const plot = plotRef.current;
    if (plot && plot.contains(document.activeElement)) stepRefs.current[selected]?.focus();
  }, [selected]);

  function announce(text: string) {
    setAnnouncement((previous) => (previous === text ? `${text}\u00a0` : text));
  }

  /** Strength from the top edge, duration from the right edge. Each drag is one undo step. */
  function startDrag(event: PointerEvent<HTMLElement>, index: number, kind: "duration" | "power", lane: Lane) {
    const plot = plotRef.current;
    const step = pattern.steps[index];
    if (event.button !== 0 || !plot || !step) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(index);

    const handle = event.currentTarget;
    const original = pattern;
    const key = `drag-${event.timeStamp}`; // Unique per gesture, so one drag is one undo step.
    const msPerPixel = viewMs / plot.getBoundingClientRect().width;
    const laneBox = handle.parentElement?.getBoundingClientRect();
    const startX = event.clientX;
    const room = viewMs - (starts[index] ?? 0);

    setReadout({ index, kind, lane });
    if (kind === "duration" && snapMs > 1 && snapMs / msPerPixel >= MIN_SNAP_GRID_PX) setSnapPx(snapMs / msPerPixel);

    track(event, kind, key, (moveEvent) => {
      // Shift turns snapping off for the rest of the movement: 1 ms and 1% steps.
      const fine = moveEvent.shiftKey;
      if (kind === "duration") {
        const ms = step.durationMs + (moveEvent.clientX - startX) * msPerPixel;
        onChange(updateStep(original, index, { durationMs: toDuration(ms, fine ? 1 : snapMs, room) }), key);
      } else if (laneBox) {
        const power = powerFromPosition(moveEvent.clientY - laneBox.top, laneBox.height, fine ? 1 : powerSnap);
        onChange(updateStep(original, index, powerChange(lane, power)), key);
      }
    });
  }

  /**
   * Pressing the body of a step selects it. Dragging it then decides by direction:
   * sideways moves the step to a new place, up or down sets its strength.
   * With no lane (the duration label under the bars) it can only move.
   */
  function startBodyDrag(event: PointerEvent<HTMLElement>, index: number, lane: Lane | null) {
    const plot = plotRef.current;
    const step = pattern.steps[index];
    if (event.button !== 0 || !plot || !step) return;
    onSelect(index);

    const original = pattern;
    const key = `drag-${event.timeStamp}`;
    const plotBox = plot.getBoundingClientRect();
    const msPerPixel = viewMs / plotBox.width;
    const laneBox = event.currentTarget.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    let mode: "move" | "power" | null = null;
    let target = index;

    track(
      event,
      null,
      key,
      (moveEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (mode === null) {
          if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
          const sideways = Math.abs(dx) > Math.abs(dy);
          mode = sideways && original.steps.length > 1 ? "move" : !sideways && lane ? "power" : null;
          if (mode === null) return;
          setDragging(mode);
          if (mode === "power" && lane) setReadout({ index, kind: "power", lane });
        }
        if (mode === "move") {
          const found = dropTarget(original, index, (moveEvent.clientX - plotBox.left) * msPerPixel);
          target = found.index;
          setDrop({ from: index, ...found });
        } else if (lane) {
          // Relative to where the press started, so grabbing the middle of a bar does not make it jump.
          const offsetY = (1 - lanePower(step, lane)) * laneBox.height + dy;
          const power = powerFromPosition(offsetY, laneBox.height, moveEvent.shiftKey ? 1 : powerSnap);
          onChange(updateStep(original, index, powerChange(lane, power)), key);
        }
      },
      (cancelled) => {
        setDrop(null);
        if (!cancelled && mode === "move" && target !== index) {
          onChange(moveStep(original, index, target));
          onSelect(target);
        }
      },
    );
  }

  /**
   * Follows one pointer until it is released or cancelled. Escape cancels: the pattern goes
   * back to how it was when the press started, and nothing is left in the undo history.
   */
  function track(
    event: PointerEvent<HTMLElement>,
    kind: DragKind | null,
    key: string,
    onMove: (moveEvent: globalThis.PointerEvent) => void,
    onEnd?: (cancelled: boolean) => void,
  ) {
    const element = event.currentTarget;
    const pointerId = event.pointerId;
    let cancelled = false;
    let finished = false;
    element.setPointerCapture(pointerId);
    setFrozenViewMs(viewMs);
    if (kind) setDragging(kind);

    const move = (moveEvent: globalThis.PointerEvent) => {
      if (!cancelled) onMove(moveEvent);
    };
    const escape = (keyEvent: globalThis.KeyboardEvent) => {
      if (keyEvent.key !== "Escape") return;
      keyEvent.preventDefault();
      keyEvent.stopPropagation();
      cancelled = true;
      onCancel(key);
      if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
      end();
    };
    const end = () => {
      if (finished) return;
      finished = true;
      element.removeEventListener("pointermove", move);
      element.removeEventListener("lostpointercapture", end);
      window.removeEventListener("keydown", escape, true);
      setFrozenViewMs(null);
      setDragging(null);
      setReadout(null);
      setSnapPx(null);
      onEnd?.(cancelled);
    };
    element.addEventListener("pointermove", move);
    element.addEventListener("lostpointercapture", end);
    window.addEventListener("keydown", escape, true);
  }

  function onStepKey(event: KeyboardEvent<HTMLDivElement>, index: number) {
    const step = pattern.steps[index];
    if (!step) return;
    const command = event.ctrlKey || event.metaKey;
    const last = pattern.steps.length - 1;
    const powerStep = event.shiftKey ? 0.01 : 0.05;
    const timeStep = event.shiftKey ? 1 : Math.max(10, snapMs);
    const key = event.key.toLowerCase();

    // Brackets by key or by physical position, so they work on keyboards where [ needs a modifier.
    const longer = event.key === "]" || (event.code === "BracketRight" && !command);
    const shorter = event.key === "[" || (event.code === "BracketLeft" && !command);

    let handled = true;
    if (event.altKey && event.key === "ArrowLeft") {
      if (index > 0) {
        onChange(moveStep(pattern, index, index - 1));
        onSelect(index - 1);
        announce(`Moved to position ${index} of ${last + 1}.`);
      }
    } else if (event.altKey && event.key === "ArrowRight") {
      if (index < last) {
        onChange(moveStep(pattern, index, index + 1));
        onSelect(index + 1);
        announce(`Moved to position ${index + 2} of ${last + 1}.`);
      }
    } else if (event.key === "ArrowLeft") onSelect(Math.max(0, index - 1));
    else if (event.key === "ArrowRight") onSelect(Math.min(last, index + 1));
    else if (event.key === "Home") onSelect(0);
    else if (event.key === "End") onSelect(last);
    else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const delta = event.key === "ArrowUp" ? powerStep : -powerStep;
      const nudge = (power: number) => Math.round(Math.min(1, Math.max(0, power + delta)) * 100) / 100;
      const change: Partial<Step> =
        arrowLane === "motor1"
          ? { motor1: nudge(step.motor1) }
          : arrowLane === "motor2"
            ? { motor2: nudge(step.motor2) }
            : { motor1: nudge(step.motor1), motor2: nudge(step.motor2) };
      const next = updateStep(pattern, index, change);
      onChange(next, `keys-power-${index}-${arrowLane}`);
      const nextStep = next.steps[index] ?? step;
      announce(
        arrowLane === "both"
          ? `Strength ${percentText(nextStep.motor1)}.`
          : `Motor ${arrowLane === "motor1" ? 1 : 2} ${percentText(lanePower(nextStep, arrowLane))}.`,
      );
    } else if (longer || shorter) {
      const delta = longer ? timeStep : -timeStep;
      const durationMs = toDuration(step.durationMs + delta, event.shiftKey ? 1 : snapMs);
      onChange(updateStep(pattern, index, { durationMs }), `keys-time-${index}`);
      announce(`${durationMs} milliseconds.`);
    } else if (!linked && !command && (key === "1" || key === "2" || key === "b")) {
      const lane: Lane = key === "1" ? "motor1" : key === "2" ? "motor2" : "both";
      setKeyLane(lane);
      announce(`Up and down now change ${lane === "both" ? "both motors" : `motor ${key}`}.`);
    } else if (!command && !event.altKey && key === "p") {
      onChange(insertStep(pattern, index + 1, event.shiftKey ? NEW_PAUSE : NEW_PULSE));
      onSelect(index + 1);
      announce(event.shiftKey ? "Added a 100 millisecond pause." : "Added a 150 millisecond pulse.");
    } else if (event.key === "Enter") {
      props.onEditValues();
    } else if (command && key === "d") {
      onChange(duplicateStep(pattern, index));
      onSelect(index + 1);
      announce("Duplicated.");
    } else if (event.key === "Delete" || event.key === "Backspace") {
      if (pattern.steps.length > 1) {
        onChange(removeStep(pattern, index));
        onSelect(Math.min(index, last - 1));
        announce(`Deleted step ${index + 1}.`);
      }
    } else handled = false;

    if (handled) event.preventDefault();
  }

  const readoutStep = readout ? pattern.steps[readout.index] : undefined;
  const readoutStart = readout ? (starts[readout.index] ?? 0) : 0;

  return (
    <div
      className="timeline"
      data-lanes={lanes.length}
      data-dragging={dragging ?? undefined}
      data-playing={playheadMs !== null || undefined}
      data-load={props.cue.kind === "load" && props.cue.n > 0 ? cuePhase : undefined}
    >
      <div className="lane-titles" aria-hidden="true">
        {lanes.map(({ lane, title, short, detail, key }) => (
          <span
            key={lane}
            className="lane-axis"
            data-keys={(!linked && (keyLane === lane || keyLane === "both")) || undefined}
            data-hint={`${title}: ${detail}. Top is 100%, bottom is off.${key ? ` Press ${key} on a step to change only this motor with ↑ ↓, B for both.` : ""}`}
          >
            <b>{title}</b>
            <b className="lane-short">{short}</b>
            <small>{detail}</small>
            {key && <small className="key-target">↑ ↓ keys</small>}
            <i className="axis-mark" style={{ top: "0%" }}>100</i>
            <i className="axis-mark" style={{ top: "50%" }}>50</i>
            <i className="axis-mark" style={{ top: "100%" }}>0</i>
          </span>
        ))}
        <span className="axis-title">
          ms
          <br />
          {snapMs > 1 ? `snap ${snapMs}` : "snap off"}
        </span>
      </div>

      <div className="plot" ref={plotRef}>
        <div className="grid" aria-hidden="true">
          {lanes.map(({ lane }) => (
            <span key={lane} className="lane-grid" />
          ))}
          {ticks.map((ms) => (
            <span key={ms} className="tick" style={{ left: percent(ms) }}>
              {ms / viewMs < 0.95 && ms}
            </span>
          ))}
          <span className="end-marker" style={{ left: percent(totalMs) }} />
          {snapPx !== null && readout && (
            <span
              className="snap-grid"
              style={{ left: percent(readoutStart), backgroundSize: `${snapPx}px 100%` }}
            />
          )}
        </div>

        <div
          className="steps"
          role="listbox"
          aria-label="Steps. Left and right arrows select. Up and down change strength. Square brackets change duration. Enter types exact values. Question mark lists every key."
          aria-orientation="horizontal"
        >
          {pattern.steps.map((step, index) => {
            const kind = stepKind(step);
            const short = kind === "pulse" && step.durationMs < SHORT_PULSE_MS;
            return (
              <div
                key={index}
                ref={(element) => {
                  stepRefs.current[index] = element;
                }}
                className="step"
                role="option"
                tabIndex={index === selected ? 0 : -1}
                aria-selected={index === selected}
                aria-label={describe(step, index, pattern.steps.length, linked)}
                data-kind={kind}
                data-short={short || undefined}
                data-active={index === activeStep || undefined}
                data-moving={drop?.from === index || undefined}
                data-cue={props.cue.kind === "edit" && props.cue.steps.includes(index) ? cuePhase : undefined}
                data-hint={`Step ${index + 1}. ← → select · ↑ ↓ strength · [ ] duration · P add pulse · ⇧P add pause · Enter type values · ? all keys`}
                style={{ left: percent(starts[index] ?? 0), width: percent(step.durationMs) }}
                onKeyDown={(event) => onStepKey(event, index)}
              >
                {lanes.map(({ lane }) => {
                  const power = lanePower(step, lane);
                  const playedStep = played.steps[index];
                  const playedPower = playedStep ? lanePower(playedStep, lane) : power;
                  const off = power === 0 && kind === "pulse";
                  return (
                    <div
                      key={lane}
                      className="cell"
                      data-off={off || undefined}
                      data-hint={
                        kind === "pause"
                          ? "A pause: both motors off. Drag up to make it a pulse, or sideways to move it."
                          : off
                            ? "This motor is off during this step. The other motor plays."
                            : "Drag sideways to move this step, up or down to change its strength. Shift for 1% steps."
                      }
                      onPointerDown={(event) => startBodyDrag(event, index, lane)}
                    >
                      {/* A non-zero bar is at least 2 px tall, so 1% never looks the same as off. */}
                      <div className="bar" style={{ height: power > 0 ? `max(2px, ${power * 100}%)` : 0 }}>
                        {playedPower < power && (
                          <div className="bar-trim" style={{ height: `${(1 - playedPower / power) * 100}%` }} />
                        )}
                      </div>
                      {kind === "pulse" && (
                        <span
                          className="power-value"
                          data-inside={power > 0.8 || undefined}
                          style={{ bottom: `${power * 100}%` }}
                          aria-hidden="true"
                        >
                          {percentText(power)}
                        </span>
                      )}
                      <div
                        className="power-handle"
                        style={{ bottom: `${power * 100}%` }}
                        data-hint="Strength: drag up or down. Snaps to 5% unless Snap is off; hold Shift for 1%. Escape cancels."
                        onPointerDown={(event) => startDrag(event, index, "power", lane)}
                      />
                    </div>
                  );
                })}
                <span
                  className="step-duration"
                  onPointerDown={(event) => startBodyDrag(event, index, null)}
                  data-hint={
                    short
                      ? `${step.durationMs} ms. Under ${SHORT_PULSE_MS} ms, a rumble motor may not spin up enough to be felt.`
                      : "This step's length in ms. Drag sideways to move the step."
                  }
                >
                  {step.durationMs}
                </span>
                <div
                  className="duration-handle"
                  data-hint="Duration: drag left or right. Snaps to the Snap size; hold Shift for 1 ms. Escape cancels."
                  onPointerDown={(event) => startDrag(event, index, "duration", "both")}
                />
              </div>
            );
          })}
        </div>

        {drop && drop.index !== drop.from && (
          <span className="drop-marker" style={{ left: percent(drop.markerMs) }} aria-hidden="true" />
        )}

        {readout && readoutStep && (
          <span
            className="drag-readout"
            data-kind={readout.kind}
            aria-hidden="true"
            style={
              readout.kind === "duration"
                ? { left: percent(readoutStart + readoutStep.durationMs) }
                : { left: percent(readoutStart + readoutStep.durationMs / 2) }
            }
          >
            {readout.kind === "duration"
              ? `${readoutStep.durationMs} ms`
              : readout.lane === "both"
                ? percentText(readoutStep.motor1)
                : `M${readout.lane === "motor1" ? 1 : 2} ${percentText(lanePower(readoutStep, readout.lane))}`}
          </span>
        )}

        {playheadMs !== null && (
          <span className="playhead" style={{ left: percent(playheadMs) }} aria-hidden="true">
            {elapsedMs !== null && <span className="playhead-time">{Math.round(elapsedMs)} ms</span>}
          </span>
        )}
      </div>

      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

function lanePower(step: Step, lane: Lane): number {
  return lane === "motor2" ? step.motor2 : step.motor1;
}

function powerChange(lane: Lane, power: number): Partial<Step> {
  if (lane === "motor1") return { motor1: power };
  if (lane === "motor2") return { motor2: power };
  return { motor1: power, motor2: power };
}

function describe(step: Step, index: number, count: number, linked: boolean): string {
  const strength = linked
    ? `strength ${percentText(step.motor1)}`
    : `motor 1 ${percentText(step.motor1)}, motor 2 ${percentText(step.motor2)}`;
  const kind = stepKind(step) === "pause" ? "pause" : strength;
  const short = stepKind(step) === "pulse" && step.durationMs < SHORT_PULSE_MS ? ", shorter than 50 ms" : "";
  return `Step ${index + 1} of ${count}: ${kind}, ${step.durationMs} milliseconds${short}`;
}
