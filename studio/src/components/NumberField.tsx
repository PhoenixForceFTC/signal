import { useState } from "react";

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onCommit: (value: number) => void;
}

/**
 * A whole-number field. Keeps the typed text until Enter or leaving the field,
 * so a half-typed number is never applied, then limits it to min and max.
 */
export function NumberField({ label, value, min, max, unit, onCommit }: Props) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    const typed = Math.round(Number(draft));
    if (draft !== null && draft.trim() !== "" && Number.isFinite(typed)) {
      const limited = Math.min(max, Math.max(min, typed));
      if (limited !== value) onCommit(limited);
    }
    setDraft(null);
  }

  return (
    <label className="number-field">
      <span className="field-label">{label}</span>
      <span className="number-input">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={draft ?? value}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
            if (event.key === "Escape") setDraft(null);
          }}
        />
        <span className="unit">{unit}</span>
      </span>
    </label>
  );
}
