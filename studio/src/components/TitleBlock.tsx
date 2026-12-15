import type { Ref } from "react";
import { LIMITS, type Pattern } from "../domain/pattern";

interface Props {
  pattern: Pattern;
  totalMs: number;
  /** The exported length, when Speed changes it. */
  exportedMs: number | null;
  source: string;
  sourceName: string;
  nameRef: Ref<HTMLInputElement>;
  onChange: (next: Pattern, mergeKey: string) => void;
}

/**
 * The pattern's name and facts, set like the title block in the corner of a drawing.
 * The name and description are plain fields that look like text until pointed at.
 */
export function TitleBlock({ pattern, totalMs, exportedMs, source, sourceName, nameRef, onChange }: Props) {
  return (
    <div className="title-block">
      <div className="title-main">
        <label className="legend" htmlFor="pattern-name">
          Pattern
        </label>
        <input
          id="pattern-name"
          ref={nameRef}
          className="name"
          value={pattern.name}
          maxLength={LIMITS.nameLength}
          placeholder="Name this pattern"
          aria-invalid={pattern.name.trim() === ""}
          autoComplete="off"
          spellCheck={false}
          data-hint="Click to rename. The name becomes the Java class name."
          onChange={(event) => onChange({ ...pattern, name: event.target.value }, "name")}
        />
        <input
          className="description"
          aria-label="Description"
          value={pattern.description}
          maxLength={LIMITS.descriptionLength}
          placeholder="What should the driver understand?"
          autoComplete="off"
          data-hint="One line on what the driver should understand. Exported as a comment."
          onChange={(event) => onChange({ ...pattern, description: event.target.value }, "description")}
        />
      </div>
      <dl className="readouts">
        <div>
          <dt className="legend">Length</dt>
          {/* Keyed by value: a new number replaces the old one with a short tick, never a count-up. */}
          <dd className="readout" key={totalMs}>
            {totalMs}
            <span className="unit"> ms</span>
          </dd>
          {exportedMs !== null && <dd className="readout-note">exports {exportedMs} ms</dd>}
        </div>
        <div>
          <dt className="legend">Steps</dt>
          <dd className="readout" key={pattern.steps.length}>
            {pattern.steps.length}
          </dd>
        </div>
        <div>
          <dt className="legend">Source</dt>
          <dd className="data">{source}</dd>
          {sourceName && <dd className="readout-note">{sourceName}</dd>}
        </div>
      </dl>
    </div>
  );
}
