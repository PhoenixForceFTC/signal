import { useEffect, useState } from "react";

/** How long a "limited to" note stays under the field. */
const NOTE_MS = 1800;

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  /** One line for the info bar when the field is pointed at or focused. */
  hint?: string;
  id?: string;
  /** How far the − and + buttons move the value. */
  step?: number;
  onCommit: (value: number) => void;
}

/**
 * A whole-number field. Keeps the typed text until Enter or leaving the field,
 * so a half-typed number is never applied, then limits it to min and max.
 * When it has to limit or ignore what was typed, it says so under the field and gives a
 * small shake, so a changed value never looks like a typo the user did not notice.
 */
export function NumberField({ label, value, min, max, unit, hint, id, step = 1, onCommit }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [note, setNote] = useState<{ n: number; text: string } | null>(null);

  useEffect(() => {
    if (note === null) return;
    const timer = window.setTimeout(() => setNote(null), NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [note]);

  const withUnit = (n: number) => `${n}${unit === "%" ? "" : " "}${unit}`;

  function warn(text: string) {
    setNote((previous) => ({ n: (previous?.n ?? 0) + 1, text }));
  }

  function commit() {
    if (draft !== null) {
      const typed = Math.round(Number(draft));
      if (draft.trim() === "" || !Number.isFinite(typed)) {
        warn(`Not a number. Kept ${withUnit(value)}.`);
      } else {
        const limited = Math.min(max, Math.max(min, typed));
        if (limited !== typed) warn(`Limited to ${withUnit(limited)}.`);
        if (limited !== value) onCommit(limited);
      }
    }
    setDraft(null);
  }

  /** The − and + buttons: to the next multiple of `step`, so 83 goes to 90, then 100. */
  function nudge(direction: 1 | -1) {
    const base = direction > 0 ? Math.floor(value / step) * step + step : Math.ceil(value / step) * step - step;
    const next = Math.min(max, Math.max(min, base));
    setDraft(null);
    if (next !== value) onCommit(next);
    else warn(direction > 0 ? `${withUnit(max)} is the most.` : `${withUnit(min)} is the least.`);
  }

  return (
    <label className="number-field" data-hint={hint}>
      <span className="field-label">{label}</span>
      <span className="number-input" data-nudge={note ? (note.n % 2 === 0 ? "a" : "b") : undefined}>
        {/* Pointer shortcuts only: the field itself takes ↑ ↓ and typing. */}
        <button type="button" className="stepper" tabIndex={-1} aria-label={`${label} down ${step}`} onClick={() => nudge(-1)}>
          −
        </button>
        <input
          id={id}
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
        <button type="button" className="stepper" tabIndex={-1} aria-label={`${label} up ${step}`} onClick={() => nudge(1)}>
          +
        </button>
      </span>
      <span className="field-note" role="status">
        {note?.text}
      </span>
    </label>
  );
}
