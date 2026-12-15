import { useState } from "react";
import { totalDurationMs, type Pattern } from "../domain/pattern";
import type { PresetGroup } from "../domain/presets";
import { PatternGlyph } from "./PatternGlyph";

interface Props {
  groups: readonly PresetGroup[];
  /** The research set shared with SIGNAL Core and Lab. Folded away, since most teams start from the presets. */
  reference: PresetGroup;
  saved: readonly Pattern[];
  /** The pattern the editor was opened from, shown as pressed. */
  current: Pattern;
  currentName: string;
  onPick: (pattern: Pattern, kind: "preset" | "saved") => void;
  onNew: () => void;
  onSave: () => void;
  onDelete: (pattern: Pattern) => void;
}

const GLYPH_WIDTH_PX = 64;

/** 01 Choose: every starting point, each drawn at its true length on one shared scale. */
export function Library({ groups, reference, saved, current, currentName, onPick, onNew, onSave, onDelete }: Props) {
  // Only used on narrower screens, where the library folds into a bar above the editor.
  const [open, setOpen] = useState(false);
  const everything = [...groups.flatMap((group) => group.patterns), ...reference.patterns, ...saved];
  const scaleMs = Math.max(...everything.map(totalDurationMs));
  const count = everything.length;

  const pick = (pattern: Pattern, kind: "preset" | "saved") => {
    onPick(pattern, kind);
    setOpen(false);
  };

  const row = (pattern: Pattern, kind: "preset" | "saved") => (
    <li key={`${kind}-${pattern.name}`} className="pattern-row">
      <button
        type="button"
        className="pattern-button"
        aria-pressed={pattern === current}
        data-hint={`${pattern.description} ${totalDurationMs(pattern)} ms.`.trim()}
        onClick={() => pick(pattern, kind)}
      >
        <span className="pattern-name">{pattern.name}</span>
        <PatternGlyph pattern={pattern} scaleMs={scaleMs} widthPx={GLYPH_WIDTH_PX} />
      </button>
      {kind === "saved" && (
        <button
          type="button"
          className="row-delete"
          aria-label={`Delete saved pattern ${pattern.name}`}
          data-hint="Deletes this saved pattern from the browser. Undo cannot bring it back."
          onClick={() => onDelete(pattern)}
        >
          ×
        </button>
      )}
    </li>
  );

  return (
    <nav className="rail library" aria-labelledby="choose-title" data-open={open}>
      <div className="rail-head">
        <h2 id="choose-title" className="legend">
          <span className="legend-number">01</span> Choose
        </h2>
        <button
          type="button"
          className="library-toggle"
          aria-expanded={open}
          aria-controls="library-body"
          onClick={() => setOpen(!open)}
        >
          <span className="library-current">{currentName || "Untitled"}</span>
          <span className="legend">{open ? "Close" : `${count} patterns`}</span>
        </button>
        <button type="button" className="small" data-hint="Starts a new pattern from one 200 ms pulse." onClick={onNew}>
          + New
        </button>
      </div>

      <div className="library-body" id="library-body">
        {groups.map((group) => (
          <section key={group.title} className="library-group" aria-label={group.title}>
            <h3 className="legend">{group.title}</h3>
            <ul>{group.patterns.map((pattern) => row(pattern, "preset"))}</ul>
          </section>
        ))}

        <details className="library-group reference">
          <summary className="legend" data-hint="Six FTC robot states, the set used in SIGNAL Core and Lab research.">
            {reference.title} · {reference.patterns.length}
          </summary>
          <ul>{reference.patterns.map((pattern) => row(pattern, "preset"))}</ul>
        </details>

        <section className="library-group saved" aria-label="Saved in this browser">
          <div className="saved-head">
            <h3 className="legend">Saved here · {saved.length}</h3>
            <button type="button" className="link small-link" data-hint="Saves the pattern being edited in this browser." onClick={onSave}>
              Save current
            </button>
          </div>
          {saved.length === 0 ? (
            <p className="note">Patterns you save stay in this browser. Export JSON to keep a copy.</p>
          ) : (
            <ul>{saved.map((pattern) => row(pattern, "saved"))}</ul>
          )}
        </section>
      </div>
    </nav>
  );
}
