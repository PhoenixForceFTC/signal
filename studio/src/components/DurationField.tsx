import { useState } from "react";
import { LIMITS } from "../domain/pattern";

interface Props {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

/** Holds the typed text until the user leaves the field, so a half-typed number is never applied. */
export function DurationField({ label, value, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    const typed = Math.round(Number(draft));
    if (draft !== null && draft.trim() !== "" && Number.isFinite(typed)) {
      const limited = Math.min(LIMITS.durationMs, Math.max(1, typed));
      if (limited !== value) onChange(limited);
    }
    setDraft(null);
  }

  return (
    <label className="duration">
      <span className="visually-hidden">{label}</span>
      <input
        type="number"
        min={1}
        max={LIMITS.durationMs}
        value={draft ?? value}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => event.key === "Enter" && commit()}
      />
      ms
    </label>
  );
}
