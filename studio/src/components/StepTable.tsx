import { LIMITS, type Pattern, type Step } from "../domain/pattern";
import { NEW_PAUSE, NEW_PULSE } from "../domain/presets";
import { insertStep, moveStep, removeStep, updateStep } from "../domain/transform";
import { DurationField } from "./DurationField";
import { Slider } from "./Slider";

interface Props {
  pattern: Pattern;
  selected: number | null;
  onSelect: (index: number | null) => void;
  onChange: (pattern: Pattern) => void;
}

export function StepTable({ pattern, selected, onSelect, onChange }: Props) {
  const { steps } = pattern;

  function add(step: Step) {
    onChange(insertStep(pattern, steps.length, step));
    onSelect(steps.length);
  }

  function move(from: number, to: number) {
    onChange(moveStep(pattern, from, to));
    onSelect(to);
  }

  function remove(index: number) {
    onChange(removeStep(pattern, index));
    onSelect(null);
  }

  const powerSlider = (step: Step, index: number, motor: "motor1" | "motor2") => (
    <Slider
      hideLabel
      label={`Step ${index + 1} ${motor === "motor1" ? "motor 1" : "motor 2"} power`}
      min={0}
      max={100}
      step={1}
      value={Math.round(step[motor] * 100)}
      display={`${Math.round(step[motor] * 100)}%`}
      onChange={(percent) => onChange(updateStep(pattern, index, { [motor]: percent / 100 }))}
    />
  );

  return (
    <section>
      <h2>Steps</h2>
      <div className="step-head" aria-hidden="true">
        <span>No.</span>
        <span>Motor 1</span>
        <span>Motor 2</span>
        <span>Duration</span>
      </div>
      <ol className="steps">
        {steps.map((step, index) => (
          <li
            key={index}
            className="step"
            data-selected={index === selected}
            onFocus={() => onSelect(index)}
          >
            <span className="step-number">{index + 1}</span>
            {powerSlider(step, index, "motor1")}
            {powerSlider(step, index, "motor2")}
            <DurationField
              label={`Step ${index + 1} duration in milliseconds`}
              value={step.durationMs}
              onChange={(durationMs) => onChange(updateStep(pattern, index, { durationMs }))}
            />
            <span className="step-actions">
              <button
                type="button"
                aria-label={`Move step ${index + 1} up`}
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`Move step ${index + 1} down`}
                disabled={index === steps.length - 1}
                onClick={() => move(index, index + 1)}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label={`Remove step ${index + 1}`}
                disabled={steps.length === 1}
                onClick={() => remove(index)}
              >
                Remove
              </button>
            </span>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button type="button" disabled={steps.length >= LIMITS.steps} onClick={() => add(NEW_PULSE)}>
          Add pulse
        </button>
        <button type="button" disabled={steps.length >= LIMITS.steps} onClick={() => add(NEW_PAUSE)}>
          Add pause
        </button>
      </div>
    </section>
  );
}
