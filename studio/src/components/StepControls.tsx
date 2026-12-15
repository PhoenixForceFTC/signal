import { useRef } from "react";
import { LIMITS, type Pattern, type Step } from "../domain/pattern";
import { stepKind, stepStarts } from "../domain/timeline";
import { duplicateStep, insertSuggested, moveStep, removeStep, setStepKind, updateStep } from "../domain/transform";
import { NumberField } from "./NumberField";

interface Props {
  pattern: Pattern;
  /** The pattern after overall intensity and speed, when they change anything. */
  played: Pattern | null;
  selected: number;
  /** One Strength field when true, a field per motor when false. Same pattern either way. */
  linked: boolean;
  onSelect: (index: number) => void;
  onChange: (next: Pattern, mergeKey?: string) => void;
  /** Shows where an Add button would put the new step while it is pointed at, or null. */
  onPreviewInsert: (index: number | null) => void;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The id of the first typed field, so Enter on the timeline can jump straight to it. */
export const FIRST_STEP_FIELD = "step-first-field";

/**
 * The selected step, typed: everything the timeline does, without dragging.
 * Strength and Duration are always here. Rarer actions sit in the ··· menu, and the
 * per-motor fields appear only when the motors are shown separately.
 */
export function StepControls({ pattern, played, selected, linked, onSelect, onChange, onPreviewInsert }: Props) {
  const menu = useRef<HTMLDetailsElement>(null);
  const step = pattern.steps[selected];
  if (!step) return null;
  const count = pattern.steps.length;
  const start = stepStarts(pattern)[selected] ?? 0;
  const full = count >= LIMITS.steps;
  const playedStep = played?.steps[selected];

  const kind = stepKind(step);

  function add(newKind: "pulse" | "pause") {
    onPreviewInsert(null);
    onChange(insertSuggested(pattern, selected + 1, newKind));
    onSelect(selected + 1);
  }

  /** Pointing at an Add button shows on the timeline where the step will go. */
  const preview = {
    onPointerEnter: () => onPreviewInsert(selected + 1),
    onPointerLeave: () => onPreviewInsert(null),
    onFocus: () => onPreviewInsert(selected + 1),
    onBlur: () => onPreviewInsert(null),
  };

  /** Runs a menu action and folds the menu away again. */
  function act(action: () => void) {
    action();
    if (menu.current) menu.current.open = false;
  }

  const percentField = (label: string, motors: (keyof Step)[], value: number, hint: string, id?: string) => (
    <NumberField
      key={`${selected}-${label}`}
      id={id}
      label={label}
      value={Math.round(value * 100)}
      min={0}
      max={100}
      unit="%"
      step={5}
      hint={hint}
      onCommit={(percent) =>
        onChange(updateStep(pattern, selected, Object.fromEntries(motors.map((motor) => [motor, percent / 100]))))
      }
    />
  );

  return (
    <section className="step-bar" aria-label={`Selected step, ${selected + 1} of ${count}`}>
      <div className="step-id">
        <p className="legend legend-ink">
          Step {pad(selected + 1)} / {pad(count)}
        </p>
        <p className="data">
          {start}–{start + step.durationMs} ms
        </p>
        <div className="segmented kind-switch" role="group" aria-label="Step kind">
          <button
            type="button"
            className="small"
            aria-pressed={kind === "pulse"}
            data-hint="A pulse: the motors run. Its strength comes from the nearest pulse."
            onClick={() => onChange(setStepKind(pattern, selected, "pulse"))}
          >
            <span className="kind-icon" data-kind="pulse" aria-hidden="true" />
            Pulse
          </button>
          <button
            type="button"
            className="small"
            aria-pressed={kind === "pause"}
            data-hint="A pause: both motors off for this long. Silence is part of the rhythm."
            onClick={() => onChange(setStepKind(pattern, selected, "pause"))}
          >
            <span className="kind-icon" data-kind="pause" aria-hidden="true" />
            Pause
          </button>
        </div>
        {playedStep && (
          <p className="data accent-text">
            exports{" "}
            {linked
              ? `${Math.round(playedStep.motor1 * 100)}%`
              : `${Math.round(playedStep.motor1 * 100)}% / ${Math.round(playedStep.motor2 * 100)}%`}
            , {playedStep.durationMs} ms
          </p>
        )}
      </div>

      <div className="fields">
        {kind === "pause"
          ? null
          : linked
          ? percentField("Strength", ["motor1", "motor2"], step.motor1, "How strong this step is. 0% is a pause.", FIRST_STEP_FIELD)
          : [
              percentField("Motor 1", ["motor1"], step.motor1, "Motor 1, usually the heavy left motor. Controllers differ.", FIRST_STEP_FIELD),
              percentField("Motor 2", ["motor2"], step.motor2, "Motor 2, usually the light right motor. Controllers differ."),
            ]}
        <NumberField
          key={`${selected}-duration`}
          label="Duration"
          value={step.durationMs}
          min={1}
          max={LIMITS.durationMs}
          unit="ms"
          step={10}
          id={kind === "pause" ? FIRST_STEP_FIELD : undefined}
          hint="How long this step lasts, to the millisecond. The − and + buttons move in 10 ms."
          onCommit={(durationMs) => onChange(updateStep(pattern, selected, { durationMs }))}
        />
      </div>

      <div className="step-actions">
        <span className="legend">Add after</span>
        <button
          type="button"
          disabled={full}
          data-hint="Adds a pulse after this step, copying the nearest pulse. P on the keyboard."
          onClick={() => add("pulse")}
          {...preview}
        >
          <span className="kind-icon" data-kind="pulse" aria-hidden="true" />
          Pulse
        </button>
        <button
          type="button"
          disabled={full}
          data-hint="Adds a pause after this step, copying the nearest pause. Shift P on the keyboard."
          onClick={() => add("pause")}
          {...preview}
        >
          <span className="kind-icon" data-kind="pause" aria-hidden="true" />
          Pause
        </button>
        <details className="menu" ref={menu}>
          <summary aria-label="More step actions" data-hint="Duplicate, move or delete this step.">
            ···
          </summary>
          <div className="menu-panel">
            <button
              type="button"
              disabled={full}
              onClick={() =>
                act(() => {
                  onChange(duplicateStep(pattern, selected));
                  onSelect(selected + 1);
                })
              }
            >
              Duplicate <kbd>⌘/Ctrl D</kbd>
            </button>
            <button
              type="button"
              aria-label={`Move step ${selected + 1} earlier`}
              disabled={selected === 0}
              onClick={() =>
                act(() => {
                  onChange(moveStep(pattern, selected, selected - 1));
                  onSelect(selected - 1);
                })
              }
            >
              Move earlier <kbd>⌥←</kbd>
            </button>
            <button
              type="button"
              aria-label={`Move step ${selected + 1} later`}
              disabled={selected === count - 1}
              onClick={() =>
                act(() => {
                  onChange(moveStep(pattern, selected, selected + 1));
                  onSelect(selected + 1);
                })
              }
            >
              Move later <kbd>⌥→</kbd>
            </button>
            <button
              type="button"
              disabled={count === 1}
              onClick={() =>
                act(() => {
                  onChange(removeStep(pattern, selected));
                  onSelect(Math.min(selected, count - 2));
                })
              }
            >
              Delete <kbd>⌫</kbd>
            </button>
          </div>
        </details>
      </div>
    </section>
  );
}
