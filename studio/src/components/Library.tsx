import { useEffect, useRef, useState, type CSSProperties } from "react";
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
  const toggle = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);

  // Opened (on narrow screens): bring the keyboard to the pattern in use, so arrow-free
  // Tab and Enter pick another straight away. Phones show the library as a sheet.
  useEffect(() => {
    const sheet = body.current;
    if (!open || !sheet) return;
    const current = sheet.querySelector<HTMLElement>('.pattern-button[aria-pressed="true"]') ?? sheet.querySelector<HTMLElement>(".pattern-button");
    // The FTC vocabulary is folded; unfold it if the pattern in use is there, so it can be seen.
    const folded = current?.closest("details");
    if (folded) folded.open = true;
    // On phones the sheet scrolls by itself. Start it with the pattern's group heading just under
    // the sheet's own head, so the pattern in use and its group are on screen without scrolling.
    const scrolls = sheet.scrollHeight > sheet.clientHeight;
    const group = current?.closest<HTMLElement>(".library-group");
    if (scrolls && group) {
      const head = sheet.querySelector<HTMLElement>(".sheet-head")?.offsetHeight ?? 0;
      sheet.scrollTop += group.getBoundingClientRect().top - sheet.getBoundingClientRect().top - head;
    }
    current?.focus({ preventScroll: scrolls });
  }, [open]);

  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };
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
        data-pattern={pattern.name}
        aria-pressed={pattern === current}
        data-hint={`${pattern.description} ${totalDurationMs(pattern)} ms.`.trim()}
        onClick={() => pick(pattern, kind)}
      >
        <span className="pattern-name">{pattern.name}</span>
        <span
          className="glyph-wrap"
          style={
            {
              "--sweep-ms": `${totalDurationMs(pattern)}ms`,
              "--sweep-px": `${(totalDurationMs(pattern) / scaleMs) * GLYPH_WIDTH_PX}px`,
            } as CSSProperties
          }
        >
          <PatternGlyph pattern={pattern} scaleMs={scaleMs} widthPx={GLYPH_WIDTH_PX} />
          {/* On hover, a line crosses the glyph at the pattern's real speed: a feel for its rhythm. */}
          <span className="glyph-sweep" aria-hidden="true" />
        </span>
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
    <nav
      className="rail library"
      aria-labelledby="choose-title"
      data-open={open}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
    >
      <div className="rail-head">
        <h2 id="choose-title" className="legend">
          <span className="legend-number">01</span> Choose
        </h2>
        <button
          ref={toggle}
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

      <div className="library-body" id="library-body" ref={body}>
        {/* Phones: the library opens as a sheet over the editor, with its own way out. */}
        <div className="sheet-head">
          <h3 className="legend legend-ink">Choose a pattern</h3>
          <button type="button" className="small" onClick={close}>
            Close
          </button>
        </div>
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
            <p className="note">Saved in this browser only. Export JSON to keep a copy.</p>
          ) : (
            <ul>{saved.map((pattern) => row(pattern, "saved"))}</ul>
          )}
        </section>
      </div>
      {open && <button type="button" className="sheet-scrim" aria-label="Close the pattern list" tabIndex={-1} onClick={close} />}
    </nav>
  );
}
