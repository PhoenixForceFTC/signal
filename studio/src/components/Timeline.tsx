import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { totalDurationMs, type Pattern, type Step } from "../domain/pattern";
import {
  powerFromPosition,
  stepKind,
  stepStarts,
  tickIntervalMs,
  toDuration,
  viewDurationMs,
} from "../domain/timeline";
import { duplicateStep, moveStep, removeStep, updateStep } from "../domain/transform";

type Lane = "both" | "motor1" | "motor2";

interface Props {
  pattern: Pattern;
  /** One "strength" lane when true, a lane per motor when false. */
  linked: boolean;
  selected: number;
  /** The step playing now, or -1. */
  activeStep: number;
  /** Playhead position in this pattern's time, or null when stopped. */
  playheadMs: number | null;
  snapMs: number;
  onSelect: (index: number) => void;
  /** Changes with the same merge key are undone together. */
  onChange: (next: Pattern, mergeKey?: string) => void;
}

const LANES: Record<"linked" | "separate", { lane: Lane; title: string; detail: string }[]> = {
  linked: [{ lane: "both", title: "Strength", detail: "Both motors" }],
  separate: [
    { lane: "motor1", title: "Motor 1", detail: "Left, heavy" },
    { lane: "motor2", title: "Motor 2", detail: "Right, light" },
  ],
};

/**
 * The pattern as the FTC SDK will play it: a row of discrete steps, each holding a constant power
 * for a whole number of milliseconds. Width is time, height is power. Nothing is smoothed,
 * because the SDK cannot ramp within a step.
 */
export function Timeline({ pattern, linked, selected, activeStep, playheadMs, snapMs, onSelect, onChange }: Props) {
  const plotRef = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  // Holding the scale still while dragging stops the timeline from rescaling under the pointer.
  const [frozenViewMs, setFrozenViewMs] = useState<number | null>(null);
  const [dragging, setDragging] = useState<"duration" | "power" | null>(null);

  const totalMs = totalDurationMs(pattern);
  const viewMs = frozenViewMs ?? viewDurationMs(totalMs);
  const starts = stepStarts(pattern);
  const percent = (ms: number) => `${(ms / viewMs) * 100}%`;
  const interval = tickIntervalMs(viewMs);
  const ticks = Array.from({ length: Math.floor(viewMs / interval) + 1 }, (_, i) => i * interval);
  const lanes = LANES[linked ? "linked" : "separate"];
  const powerSnap = snapMs > 1 ? 5 : 1;

  // Keyboard selection moves focus with it, but only if focus is already in the timeline.
  useEffect(() => {
    const plot = plotRef.current;
    if (plot && plot.contains(document.activeElement)) stepRefs.current[selected]?.focus();
  }, [selected]);

  function startDrag(event: PointerEvent<HTMLElement>, index: number, kind: "duration" | "power", lane: Lane) {
    const plot = plotRef.current;
    const step = pattern.steps[index];
    if (event.button !== 0 || !plot || !step) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(index);

    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const original = pattern;
    const key = `drag-${event.timeStamp}`; // Unique per gesture, so one drag is one undo step.
    const msPerPixel = viewMs / plot.getBoundingClientRect().width;
    const laneBox = handle.parentElement?.getBoundingClientRect();
    const startX = event.clientX;
    const room = viewMs - (starts[index] ?? 0);
    setFrozenViewMs(viewMs);
    setDragging(kind);

    const move = (moveEvent: globalThis.PointerEvent) => {
      if (kind === "duration") {
        const durationMs = toDuration(step.durationMs + (moveEvent.clientX - startX) * msPerPixel, snapMs, room);
        onChange(updateStep(original, index, { durationMs }), key);
      } else if (laneBox) {
        const power = powerFromPosition(moveEvent.clientY - laneBox.top, laneBox.height, powerSnap);
        onChange(updateStep(original, index, powerChange(lane, power)), key);
      }
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("lostpointercapture", end);
      setFrozenViewMs(null);
      setDragging(null);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("lostpointercapture", end);
  }

  function onStepKey(event: KeyboardEvent<HTMLDivElement>, index: number) {
    const step = pattern.steps[index];
    if (!step) return;
    const command = event.ctrlKey || event.metaKey;
    const last = pattern.steps.length - 1;
    const powerStep = event.shiftKey ? 0.01 : 0.05;
    const timeStep = event.shiftKey ? 1 : Math.max(10, snapMs);

    // Brackets by key or by physical position, so they work on keyboards where [ needs a modifier.
    const longer = event.key === "]" || (event.code === "BracketRight" && !command);
    const shorter = event.key === "[" || (event.code === "BracketLeft" && !command);

    let handled = true;
    if (event.altKey && event.key === "ArrowLeft") {
      onChange(moveStep(pattern, index, index - 1));
      onSelect(Math.max(0, index - 1));
    } else if (event.altKey && event.key === "ArrowRight") {
      onChange(moveStep(pattern, index, index + 1));
      onSelect(Math.min(last, index + 1));
    } else if (event.key === "ArrowLeft") onSelect(Math.max(0, index - 1));
    else if (event.key === "ArrowRight") onSelect(Math.min(last, index + 1));
    else if (event.key === "Home") onSelect(0);
    else if (event.key === "End") onSelect(last);
    else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const delta = event.key === "ArrowUp" ? powerStep : -powerStep;
      const nudge = (power: number) => Math.round(Math.min(1, Math.max(0, power + delta)) * 100) / 100;
      onChange(
        updateStep(pattern, index, { motor1: nudge(step.motor1), motor2: nudge(step.motor2) }),
        `keys-power-${index}`,
      );
    } else if (longer || shorter) {
      const delta = longer ? timeStep : -timeStep;
      const durationMs = toDuration(step.durationMs + delta, event.shiftKey ? 1 : snapMs);
      onChange(updateStep(pattern, index, { durationMs }), `keys-time-${index}`);
    } else if (command && event.key.toLowerCase() === "d") {
      onChange(duplicateStep(pattern, index));
      onSelect(index + 1);
    } else if (event.key === "Delete" || event.key === "Backspace") {
      if (pattern.steps.length > 1) {
        onChange(removeStep(pattern, index));
        onSelect(Math.min(index, last - 1));
      }
    } else handled = false;

    if (handled) event.preventDefault();
  }

  return (
    <div className="timeline" data-lanes={lanes.length} data-dragging={dragging ?? undefined}>
      <div className="lane-titles" aria-hidden="true">
        {lanes.map(({ lane, title, detail }) => (
          <span key={lane}>
            <b>{title}</b>
            {detail}
          </span>
        ))}
        <span className="axis-title">ms</span>
      </div>

      <div className="plot" ref={plotRef}>
        <div className="grid" aria-hidden="true">
          {ticks.map((ms) => (
            <span key={ms} className="tick" style={{ left: percent(ms) }}>
              {ms / viewMs < 0.95 && ms}
            </span>
          ))}
          <span className="end-marker" style={{ left: percent(totalMs) }} />
        </div>

        <div
          className="steps"
          role="listbox"
          aria-label="Steps. Left and right arrows select. Up and down change strength. Square brackets change duration."
          aria-orientation="horizontal"
        >
          {pattern.steps.map((step, index) => (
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
              data-kind={stepKind(step)}
              data-active={index === activeStep || undefined}
              style={{ left: percent(starts[index] ?? 0), width: percent(step.durationMs) }}
              onPointerDown={(event) => event.button === 0 && onSelect(index)}
              onKeyDown={(event) => onStepKey(event, index)}
            >
              {lanes.map(({ lane }) => {
                const power = lane === "motor1" ? step.motor1 : lane === "motor2" ? step.motor2 : step.motor1;
                return (
                  <div key={lane} className="cell">
                    <div className="bar" style={{ height: `${power * 100}%` }} />
                    <div
                      className="power-handle"
                      style={{ bottom: `${power * 100}%` }}
                      title="Drag up or down to change strength"
                      onPointerDown={(event) => startDrag(event, index, "power", lane)}
                    />
                  </div>
                );
              })}
              <span className="step-duration">{step.durationMs}</span>
              <div
                className="duration-handle"
                title="Drag left or right to change duration"
                onPointerDown={(event) => startDrag(event, index, "duration", "both")}
              />
            </div>
          ))}
        </div>

        {playheadMs !== null && <span className="playhead" style={{ left: percent(playheadMs) }} aria-hidden="true" />}
      </div>
    </div>
  );
}

function powerChange(lane: Lane, power: number): Partial<Step> {
  if (lane === "motor1") return { motor1: power };
  if (lane === "motor2") return { motor2: power };
  return { motor1: power, motor2: power };
}

function describe(step: Step, index: number, count: number, linked: boolean): string {
  const strength = linked
    ? `strength ${Math.round(step.motor1 * 100)}%`
    : `motor 1 ${Math.round(step.motor1 * 100)}%, motor 2 ${Math.round(step.motor2 * 100)}%`;
  const kind = stepKind(step) === "pause" ? "pause" : strength;
  return `Step ${index + 1} of ${count}: ${kind}, ${step.durationMs} milliseconds`;
}
