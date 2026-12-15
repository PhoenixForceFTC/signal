interface Props {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  display: string;
  hideLabel?: boolean;
  hint?: string;
  onChange: (value: number) => void;
}

export function Slider({ label, min, max, step, value, display, hideLabel = false, hint, onChange }: Props) {
  return (
    <label className="slider" data-hint={hint}>
      <span className={hideLabel ? "visually-hidden" : "slider-label"}>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
      <output>{display}</output>
    </label>
  );
}
