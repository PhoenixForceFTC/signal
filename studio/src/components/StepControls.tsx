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
  linked: boolean;
  onSelect: (index: number) => void;
  onChange: (next: Pattern, mergeKey?: string) => void;
}

/** Typed values and buttons for the selected step: everything the timeline does, without dragging. */
export function StepControls({ pattern, played, selected, linked, onSelect, onChange }: Props) {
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

  const percentField = (label: string, motors: (keyof Step)[], value: number) => (
    <NumberField
      key={`${selected}-${label}`}
      label={label}
      value={Math.round(value * 100)}
      min={0}
      max={100}
      unit="%"
      onCommit={(percent) =>
        onChange(updateStep(pattern, selected, Object.fromEntries(motors.map((motor) => [motor, percent / 100]))))
      }
    />
  );

  return (
    <div className="step-controls">
      <div className="step-summary">
        <h3>
          Step {selected + 1} <span className="muted">of {count}</span>
        </h3>
        <p className="measure">
          {stepKind(step)} · {start}–{start + step.durationMs} ms
        </p>
        {playedStep && (
          <p className="measure accent-text">
            exports as{" "}
            {linked
              ? `${Math.round(playedStep.motor1 * 100)}%`
              : `${Math.round(playedStep.motor1 * 100)}% / ${Math.round(playedStep.motor2 * 100)}%`}
            , {playedStep.durationMs} ms
          </p>
        )}
      </div>

      <div className="fields">
        {linked
          ? percentField("Strength", ["motor1", "motor2"], step.motor1)
          : [percentField("Motor 1", ["motor1"], step.motor1), percentField("Motor 2", ["motor2"], step.motor2)]}
        <NumberField
          key={`${selected}-duration`}
          label="Duration"
          value={step.durationMs}
          min={1}
          max={LIMITS.durationMs}
          unit="ms"
          onCommit={(durationMs) => onChange(updateStep(pattern, selected, { durationMs }))}
        />
      </div>

      <div className="button-row">
        <button type="button" disabled={full} onClick={() => add(NEW_PULSE)}>
          Add pulse
        </button>
        <button type="button" disabled={full} onClick={() => add(NEW_PAUSE)}>
          Add pause
        </button>
        <span className="divider" aria-hidden="true" />
        <button
          type="button"
          disabled={full}
          onClick={() => {
            onChange(duplicateStep(pattern, selected));
            onSelect(selected + 1);
          }}
        >
          Duplicate
        </button>
        <button
          type="button"
          aria-label={`Move step ${selected + 1} earlier`}
          disabled={selected === 0}
          onClick={() => {
            onChange(moveStep(pattern, selected, selected - 1));
            onSelect(selected - 1);
          }}
        >
          ← Earlier
        </button>
        <button
          type="button"
          aria-label={`Move step ${selected + 1} later`}
          disabled={selected === count - 1}
          onClick={() => {
            onChange(moveStep(pattern, selected, selected + 1));
            onSelect(selected + 1);
          }}
        >
          Later →
        </button>
        <button
          type="button"
          disabled={count === 1}
          onClick={() => {
            onChange(removeStep(pattern, selected));
            onSelect(Math.min(selected, count - 2));
          }}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
