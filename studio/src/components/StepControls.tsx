import { useRef } from "react";
import { LIMITS, type Pattern, type Step } from "../domain/pattern";
import { NEW_PAUSE, NEW_PULSE } from "../domain/presets";
import { stepKind, stepStarts } from "../domain/timeline";
import { duplicateStep, insertStep, moveStep, removeStep, updateStep } from "../domain/transform";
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
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The id of the first typed field, so Enter on the timeline can jump straight to it. */
export const FIRST_STEP_FIELD = "step-first-field";

/**
 * The selected step, typed: everything the timeline does, without dragging.
 * Strength and Duration are always here. Rarer actions sit in the ··· menu, and the
 * per-motor fields appear only when the motors are shown separately.
 */
export function StepControls({ pattern, played, selected, linked, onSelect, onChange }: Props) {
  const menu = useRef<HTMLDetailsElement>(null);
  const step = pattern.steps[selected];
  if (!step) return null;
  const count = pattern.steps.length;
  const start = stepStarts(pattern)[selected] ?? 0;
  const full = count >= LIMITS.steps;
  const playedStep = played?.steps[selected];

  function add(newStep: Step) {
    onChange(insertStep(pattern, selected + 1, newStep));
    onSelect(selected + 1);
  }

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
          {stepKind(step)} · {start}–{start + step.durationMs} ms
        </p>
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
        {linked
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
          hint="How long this step lasts, to the millisecond."
          onCommit={(durationMs) => onChange(updateStep(pattern, selected, { durationMs }))}
        />
      </div>

      <div className="step-actions">
        <button type="button" disabled={full} data-hint="Adds a full-strength 150 ms pulse after this step." onClick={() => add(NEW_PULSE)}>
          + Pulse
        </button>
        <button type="button" disabled={full} data-hint="Adds a 100 ms pause after this step." onClick={() => add(NEW_PAUSE)}>
          + Pause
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
