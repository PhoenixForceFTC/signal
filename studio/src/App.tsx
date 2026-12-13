import { useEffect, useEffectEvent, useState, type ChangeEvent } from "react";
import { ExportPanel, type ExportTarget } from "./components/ExportPanel";
import { PresetPicker } from "./components/PresetPicker";
import { PreviewOutput } from "./components/PreviewOutput";
import { Slider } from "./components/Slider";
import { StepControls } from "./components/StepControls";
import { Timeline } from "./components/Timeline";
import { createHistory, record, redo, undo, type History } from "./domain/history";
import { coreRegisterLine, coreWhenLine, javaClassName, toCoreJava, toJava } from "./domain/java";
import {
  LIMITS,
  parsePattern,
  serializePattern,
  totalDurationMs,
  validatePattern,
  type Pattern,
} from "./domain/pattern";
import { BLANK, PRESET_GROUPS, PRESETS } from "./domain/presets";
import { VOCABULARY_GROUP } from "./domain/vocabulary";
import { mapTime, stepIndexAt } from "./domain/timeline";
import { applyAdjustments, linkMotors, motorsLinked, NO_ADJUSTMENTS, type Adjustments } from "./domain/transform";
import { downloadText } from "./files";
import { loadPatterns, savePatterns } from "./storage";
import { usePreview } from "./preview/usePreview";

/** Where the pattern being edited came from. Presets themselves never change. */
interface Source {
  readonly kind: "preset" | "saved" | "new" | "file";
  readonly pattern: Pattern;
}

/** Everything undo and redo can take back. */
interface Doc {
  readonly pattern: Pattern;
  readonly adjustments: Adjustments;
  readonly source: Source;
}

const SNAP_CHOICES = [
  { ms: 1, label: "Off" },
  { ms: 10, label: "10 ms" },
  { ms: 50, label: "50 ms" },
  { ms: 100, label: "100 ms" },
];

const SOURCE_TEXT: Record<Source["kind"], string> = {
  preset: "From preset",
  saved: "Saved pattern",
  new: "New pattern",
  file: "Imported from file",
};

const browserStorage = () => window.localStorage;
const PICKER_GROUPS = [...PRESET_GROUPS, VOCABULARY_GROUP];
const firstPattern = PRESETS[1] as Pattern;

export function App() {
  const [library, setLibrary] = useState(() => loadPatterns(browserStorage));
  const [history, setHistory] = useState<History<Doc>>(() =>
    createHistory({ pattern: firstPattern, adjustments: NO_ADJUSTMENTS, source: { kind: "preset", pattern: firstPattern } }),
  );
  const [selectedRaw, setSelected] = useState(0);
  const [separateMotors, setSeparateMotors] = useState(false);
  const [snapMs, setSnapMs] = useState(10);
  const [exportTarget, setExportTarget] = useState<ExportTarget>("sdk");
  const [message, setMessage] = useState(library.problem ?? "");
  const preview = usePreview();

  const { pattern, adjustments, source } = history.present;
  const selected = Math.min(selectedRaw, pattern.steps.length - 1);
  const linked = !separateMotors && motorsLinked(pattern);
  const isAdjusted = adjustments.intensity !== 1 || adjustments.speed !== 1;
  const isEdited = pattern !== source.pattern || isAdjusted;

  // Everything that leaves Studio (playback, Java, JSON, saved copies) uses `output`.
  const output = applyAdjustments(pattern, adjustments);
  const check = validatePattern(output);
  const core = exportTarget === "core";
  const java = check.ok ? (core ? toCoreJava(check.pattern) : toJava(check.pattern)) : null;
  const className = javaClassName(output.name, core ? "Pattern" : "Rumble");
  const errors = check.ok ? [] : [...check.errors, ...(validatePattern(pattern).ok ? [SPEED_HINT] : [])];

  const elapsed = preview.state.elapsedMs;
  const activeStep = elapsed === null ? -1 : stepIndexAt(output, elapsed);
  const playheadMs = elapsed === null ? null : mapTime(output, pattern, elapsed);

  useEffect(() => {
    if (!isEdited) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isEdited]);

  function commit(next: Doc, mergeKey?: string) {
    preview.stop();
    setHistory((current) => record(current, next, mergeKey ?? null));
  }

  function edit(next: Pattern, mergeKey?: string) {
    commit({ ...history.present, pattern: next }, mergeKey);
    setMessage("");
  }

  function adjust(change: Partial<Adjustments>, mergeKey?: string) {
    commit({ ...history.present, adjustments: { ...adjustments, ...change } }, mergeKey);
  }

  /** Opening never needs a "discard changes?" question: one Undo brings the old pattern back. */
  function open(next: Pattern, kind: Source["kind"], note = "") {
    commit({ pattern: next, adjustments: NO_ADJUSTMENTS, source: { kind, pattern: next } });
    setSelected(0);
    setMessage(note || (isEdited ? `Opened "${next.name}". Undo brings back what you had.` : ""));
  }

  /** Puts back the pattern as it was opened. An ordinary edit, so Undo returns to the changes. */
  function revert() {
    commit({ pattern: source.pattern, adjustments: NO_ADJUSTMENTS, source });
    setMessage(`Back to the original "${source.pattern.name}". Undo brings your changes back.`);
  }

  const undoChange = () => {
    preview.stop();
    setHistory(undo);
    setMessage("");
  };
  const redoChange = () => {
    preview.stop();
    setHistory(redo);
    setMessage("");
  };
  // Playback only ever starts here, from a click or a key press, never from an edit.
  const togglePlay = () => (elapsed === null ? check.ok && preview.play(output) : preview.stop());

  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    const typing = target.matches("input:not([type=range]), textarea, select, [contenteditable]");
    const command = event.metaKey || event.ctrlKey;
    if (command && event.key.toLowerCase() === "z" && !typing) {
      event.preventDefault();
      if (event.shiftKey) redoChange();
      else undoChange();
    } else if (command && event.key.toLowerCase() === "y" && !typing) {
      event.preventDefault();
      redoChange();
    } else if (event.key === " " && !typing && !target.matches("button, summary, a, label")) {
      event.preventDefault();
      togglePlay();
    }
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onShortcut(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  function setMotorMode(separate: boolean) {
    setSeparateMotors(separate);
    if (!separate && !motorsLinked(pattern)) {
      edit(linkMotors(pattern));
      setMessage("Linked the motors: each step now uses the stronger of the two. Undo to go back.");
    }
  }

  function save() {
    const existing = library.patterns.find((saved) => saved.name === output.name);
    const replacingOther = existing && !(source.kind === "saved" && source.pattern === existing);
    if (replacingOther && !window.confirm(`Replace the saved pattern "${output.name}"?`)) return;

    const patterns = existing
      ? library.patterns.map((saved) => (saved === existing ? output : saved))
      : [...library.patterns, output];
    if (!savePatterns(browserStorage, patterns)) {
      setMessage("Could not save in this browser. Use Download JSON to keep this pattern.");
      return;
    }
    setLibrary({ patterns, problem: null });
    open(output, "saved", `Saved "${output.name}" in this browser.`);
  }

  function remove(target: Pattern) {
    if (!window.confirm(`Delete the saved pattern "${target.name}"? This cannot be undone.`)) return;
    const patterns = library.patterns.filter((saved) => saved !== target);
    if (!savePatterns(browserStorage, patterns)) {
      setMessage("Could not delete the pattern in this browser.");
      return;
    }
    setLibrary({ patterns, problem: null });
    setMessage(`Deleted "${target.name}".`);
  }

  async function importJson(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    const text = file.size > 1_000_000 ? "" : await file.text();
    input.value = ""; // Lets the user pick the same file again after fixing it.
    const result = parsePattern(text);
    if (!result.ok) {
      setMessage(`Could not import ${file.name}. ${result.errors.slice(0, 3).join(" ")}`);
      return;
    }
    open(result.pattern, "file", `Imported "${result.pattern.name}".`);
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(`${what} copied.`);
    } catch {
      setMessage("The browser blocked copying. Use Download instead.");
    }
  }

  return (
    <>
      <header className="masthead">
        <p className="wordmark">
          SIGNAL <span>Studio</span>
        </p>
        <p className="tagline">Feel what your robot knows.</p>
        <p className="lab">
          LAB–001 · 10100 Labs ·{" "}
          <a href="./lab.html">
            SIGNAL Lab
          </a>
        </p>
      </header>

      <main className="workspace">
        <section className="stage choose" aria-labelledby="choose-title">
          <StageTitle id="choose-title" number="01" title="Choose" hint="Start from a preset or a blank pattern." />
          <PresetPicker
            groups={PICKER_GROUPS}
            saved={library.patterns}
            current={source.pattern}
            onPick={(next, kind) => open(next, kind)}
            onNew={() => open(BLANK, "new")}
            onDelete={remove}
          />
        </section>

        <section className="stage shape" aria-labelledby="shape-title">
          <StageTitle id="shape-title" number="02" title="Shape" hint="Drag the steps, or type exact values below." />

          <div className="identity">
            <label>
              <span className="visually-hidden">Pattern name</span>
              <input
                className="name"
                value={pattern.name}
                maxLength={LIMITS.nameLength}
                placeholder="Name this pattern"
                aria-invalid={pattern.name.trim() === ""}
                onChange={(event) => edit({ ...pattern, name: event.target.value }, "name")}
              />
            </label>
            <p className="provenance">
              {SOURCE_TEXT[source.kind]}
              {source.kind !== "new" && ` “${source.pattern.name}”`}
              {isEdited && (
                <>
                  <span className="edited">
                    {" "}
                    · edited{source.kind === "preset" && ", the preset itself is unchanged"} ·{" "}
                  </span>
                  <button type="button" className="link" onClick={revert}>
                    {source.kind === "new" ? "Start over" : "Revert"}
                  </button>
                </>
              )}
            </p>
            <label>
              <span className="visually-hidden">Description</span>
              <input
                className="description"
                value={pattern.description}
                maxLength={LIMITS.descriptionLength}
                placeholder="What should the driver understand?"
                onChange={(event) => edit({ ...pattern, description: event.target.value }, "description")}
              />
            </label>
          </div>

          <div className="transport">
            <button
              type="button"
              className="play"
              aria-keyshortcuts="Space"
              disabled={!check.ok}
              onClick={togglePlay}
            >
              {elapsed === null ? "▶ Play" : "■ Stop"}
            </button>
            <PreviewOutput
              capabilities={preview.capabilities}
              choice={preview.choice}
              target={preview.target}
              autoTarget={preview.autoTarget}
              state={preview.state}
              onChoose={preview.choose}
              onFelt={preview.confirmFelt}
            />
            <div className="history" role="group" aria-label="History">
              <button type="button" aria-keyshortcuts="Control+Z Meta+Z" disabled={history.past.length === 0} onClick={undoChange}>
                Undo
              </button>
              <button
                type="button"
                aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
                disabled={history.future.length === 0}
                onClick={redoChange}
              >
                Redo
              </button>
            </div>
          </div>

          <Timeline
            pattern={pattern}
            played={output}
            linked={linked}
            selected={selected}
            activeStep={activeStep}
            playheadMs={playheadMs}
            snapMs={snapMs}
            onSelect={setSelected}
            onChange={edit}
          />

          <div className="timeline-footer">
            <p className="measure">
              <b>{totalDurationMs(pattern)} ms</b> · {pattern.steps.length} step{pattern.steps.length === 1 ? "" : "s"}
              {adjustments.speed !== 1 && check.ok && (
                <span className="accent-text"> · exports as {totalDurationMs(output)} ms</span>
              )}
              {adjustments.intensity !== 1 && <span className="accent-text"> · grey tops are cut by Intensity</span>}
            </p>
            <label className="inline-select">
              Snap
              <select value={snapMs} onChange={(event) => setSnapMs(Number(event.target.value))}>
                {SNAP_CHOICES.map(({ ms, label }) => (
                  <option key={ms} value={ms}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div className="segmented" role="group" aria-label="Motors">
              <button type="button" aria-pressed={linked} onClick={() => setMotorMode(false)}>
                Linked motors
              </button>
              <button type="button" aria-pressed={!linked} onClick={() => setMotorMode(true)}>
                Separate motors
              </button>
            </div>
          </div>
          <p className="keys note" aria-hidden="true">
            Drag a step: sideways to move it, up or down for strength, its right edge for duration.
            <br />
            Keys on a selected step: ← → select · ↑ ↓ strength · [ ] duration · ⌥← ⌥→ move · ⌘/Ctrl D duplicate ·
            ⌫ delete · Space play · ⌘/Ctrl Z undo
          </p>

          <StepControls
            pattern={pattern}
            played={isAdjusted ? output : null}
            selected={selected}
            linked={linked}
            onSelect={setSelected}
            onChange={edit}
          />

          <div className="whole">
            <h3>Whole pattern</h3>
            <Slider
              label="Intensity"
              min={10}
              max={100}
              step={5}
              value={Math.round(adjustments.intensity * 100)}
              display={`${Math.round(adjustments.intensity * 100)}%`}
              onChange={(percent) => adjust({ intensity: percent / 100 }, "intensity")}
            />
            <Slider
              label="Speed"
              min={50}
              max={200}
              step={5}
              value={Math.round(adjustments.speed * 100)}
              display={`${adjustments.speed.toFixed(2)}×`}
              onChange={(percent) => adjust({ speed: percent / 100 }, "speed")}
            />
            <p className="note">
              {isAdjusted ? (
                <>
                  Applied on export and playback. Steps keep their own values, so dragging still edits them.{" "}
                  <button type="button" className="link" onClick={() => adjust(NO_ADJUSTMENTS)}>
                    Reset
                  </button>
                </>
              ) : (
                "Scales every step at once when exported."
              )}
            </p>
          </div>
        </section>

        <section className="stage export" aria-labelledby="export-title">
          <StageTitle id="export-title" number="03" title="Export" hint="Paste it into your robot code." />
          <ExportPanel
            target={exportTarget}
            onTarget={setExportTarget}
            java={java}
            className={className}
            registerLine={coreRegisterLine(output)}
            whenLine={coreWhenLine(output)}
            errors={errors}
            message={message}
            onCopy={(text, what) => void copy(text, what)}
            onDownloadJava={() => java && downloadText(`${className}.java`, java)}
            onCopyJson={() => void copy(serializePattern(output), "JSON")}
            onDownloadJson={() => downloadText(`${className.replace(/(Rumble|Pattern)$/, "")}.signal.json`, serializePattern(output))}
            onImport={(event) => void importJson(event)}
            onSave={save}
          />
        </section>
      </main>

      {/* Phones only: Export is far down the page, so the two main actions stay in reach. */}
      <div className="dock" role="group" aria-label="Quick actions">
        <p className="dock-message" aria-hidden="true">
          {message}
        </p>
        <button type="button" className="play" disabled={!check.ok} onClick={togglePlay}>
          {elapsed === null ? "▶ Play" : "■ Stop"}
        </button>
        <button type="button" className="primary" disabled={java === null} onClick={() => java && void copy(java, "Java")}>
          Copy Java
        </button>
      </div>
    </>
  );
}

const SPEED_HINT = "Speed is stretching a step past 10 seconds. Raise Speed or shorten the step.";

function StageTitle({ id, number, title, hint }: { id: string; number: string; title: string; hint: string }) {
  return (
    <header className="stage-title">
      <span className="stage-number" aria-hidden="true">
        {number}
      </span>
      <h2 id={id}>{title}</h2>
      <p>{hint}</p>
    </header>
  );
}
