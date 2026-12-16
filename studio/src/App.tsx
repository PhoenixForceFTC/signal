import { lazy, Suspense, useEffect, useEffectEvent, useReducer, useRef, useState, type ChangeEvent } from "react";
import { ExportPanel, type ExportTarget } from "./components/ExportPanel";
import { Wordmark } from "./components/Brand";
import { BitTag } from "./components/Glyphs";
import { HardwareDialog } from "./components/HardwareDialog";
import { HelpMenu } from "./components/HelpMenu";
import { InfoLine } from "./components/InfoLine";
import { KeysDialog } from "./components/KeysDialog";
import { Library } from "./components/Library";
import { PreviewOutput } from "./components/PreviewOutput";
import { Slider } from "./components/Slider";
import { FIRST_STEP_FIELD, StepControls } from "./components/StepControls";
import { Timeline } from "./components/Timeline";
import { TitleBlock } from "./components/TitleBlock";
import { SpatialView } from "./spatial/SpatialView";
import {
  editActions,
  learnReducer,
  loadLearnProgress,
  NOT_RUNNING,
  saveLearnProgress,
  visibleLesson,
  type LearnAction,
} from "./learn/lessons";
import { changedSteps, describeChange } from "./domain/changes";
import { readHandoff } from "./domain/handoff";
import { createHistory, discardMerge, record, redo, undo, type History } from "./domain/history";
import { coreRegisterLine, coreWhenLine, javaClassName, toCoreJava, toJava } from "./domain/java";
import {
  parsePattern,
  serializePattern,
  totalDurationMs,
  validatePattern,
  type Pattern,
} from "./domain/pattern";
import { BLANK, PRESET_GROUPS, PRESETS } from "./domain/presets";
import { OUTPUT_INFO } from "./preview/capabilities";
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

const browserStorage = () => window.localStorage;
const firstPattern = PRESETS[1] as Pattern;
/**
 * A pattern and export target chosen before Studio opened: on the homepage or in Start
 * (`studio/?pattern=object-acquired&export=core`). Read once; unknown values are ignored.
 */
const handoff = typeof window === "undefined" ? { pattern: null, target: null } : readHandoff(window.location.search);
const ADVANCED_KEY = "signal.studio.advanced";
/** How long a message stays in the info line before the hints come back. */
const MESSAGE_MS = 8000;
/** How long Copy Java says "Copied" (or that copying failed) before it goes back to normal. */
const COPIED_MS = 1600;

/**
 * A visual cue for the last discrete change: which steps it touched, or that a whole pattern
 * was loaded. `n` counts cues, so the timeline can restart its animation for each new one.
 * Drags set no cue: the bars already move under the pointer.
 */
export interface Cue {
  readonly n: number;
  readonly kind: "edit" | "load";
  readonly steps: readonly number[];
  /** The pattern before the change, so the timeline can slide steps from where they were. */
  readonly from: Pattern | null;
}

/** What changed between two editing states, as a cue. */
function cueFor(before: Doc, after: Doc, n: number): Cue {
  const loaded =
    after.source.pattern !== before.source.pattern ||
    (after.pattern === after.source.pattern && before.pattern !== after.pattern);
  return loaded
    ? { n, kind: "load", steps: [], from: before.pattern }
    : { n, kind: "edit", steps: changedSteps(before.pattern.steps, after.pattern.steps), from: before.pattern };
}

const SPATIAL_KEY = "signal.studio.spatial";

// SIGNAL Learn's coach is only downloaded when someone starts Learn.
const Coach = lazy(() => import("./learn/Coach"));

/** True if a pattern state holds work of the user's own, rather than an untouched preset. */
function isOwnWork(doc: Doc): boolean {
  return doc.source.kind !== "preset" || doc.pattern !== doc.source.pattern || doc.adjustments !== NO_ADJUSTMENTS;
}

/** Whether a panel was left open last time. A preference only, so failures are ignored. */
function loadFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function saveFlag(key: string, on: boolean) {
  try {
    window.localStorage.setItem(key, on ? "1" : "0");
  } catch {
    // Only a preference: if the browser refuses, it is simply not remembered.
  }
}

export function App() {
  const [library, setLibrary] = useState(() => loadPatterns(browserStorage));
  const [history, setHistory] = useState<History<Doc>>(() => {
    const opening = handoff.pattern ?? firstPattern;
    return createHistory({ pattern: opening, adjustments: NO_ADJUSTMENTS, source: { kind: "preset", pattern: opening } });
  });
  const [selectedRaw, setSelected] = useState(0);
  const [separateMotors, setSeparateMotors] = useState(false);
  const [snapMs, setSnapMs] = useState(10);
  const [exportTarget, setExportTarget] = useState<ExportTarget>(handoff.target ?? "sdk");
  const [message, setMessage] = useState(
    library.problem ?? (handoff.pattern ? `Opened "${handoff.pattern.name}". Press Play or Space to feel it.` : ""),
  );
  const [cue, setCue] = useState<Cue>({ n: 0, kind: "load", steps: [], from: null });
  // Where an Add button would put a new step, while it is pointed at.
  const [insertPreview, setInsertPreview] = useState<number | null>(null);
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);
  const [advanced, setAdvanced] = useState(() => loadFlag(ADVANCED_KEY));
  // The optional spatial view. Off by default; nothing of it loads until it is opened.
  const [spatial, setSpatial] = useState(() => loadFlag(SPATIAL_KEY));
  // SIGNAL Learn: the lesson state, what was in the editor when it started (so leaving can put
  // it back), and whether it has been finished before (kept in this browser only).
  // A link to Studio ending #learn (as the landing page will use) opens Learn straight away.
  const [learn, learnDispatch] = useReducer(learnReducer, NOT_RUNNING, (none) =>
    typeof window !== "undefined" && window.location.hash === "#learn" ? learnReducer(none, { type: "start" }) : none,
  );
  const [learnFrom, setLearnFrom] = useState<Doc | null>(null);
  const [learnProgress, setLearnProgress] = useState(() => loadLearnProgress(() => window.localStorage));
  // A drag counts for Learn when it ends, not on its first pixel.
  const learnPending = useRef(new Set<LearnAction>());
  const keysDialog = useRef<HTMLDialogElement>(null);
  const hardwareDialog = useRef<HTMLDialogElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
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
    if (copied === null) return;
    const timer = window.setTimeout(() => setCopied(null), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  // The handoff has been read: take it out of the address, so a reload opens Studio as usual
  // and a copied link does not reset someone else's editor. The #learn part stays.
  useEffect(() => {
    if (window.location.search === "") return;
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.hash);
  }, []);

  useEffect(() => {
    if (message === "") return;
    const timer = window.setTimeout(() => setMessage(""), MESSAGE_MS);
    return () => window.clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (!isEdited) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isEdited]);

  function commit(next: Doc, mergeKey?: string) {
    preview.stop();
    for (const action of editActions(history.present.pattern.steps, next.pattern.steps)) {
      if (mergeKey?.startsWith("drag-")) learnPending.current.add(action);
      else learnDispatch({ type: "did", action });
    }
    if (!mergeKey?.startsWith("drag-")) setCue((cue) => cueFor(history.present, next, cue.n + 1));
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

  // What Undo and Redo would change, in a few words, worked out from the history itself.
  const lastDone = history.past.at(-1);
  const nextRedo = history.future[0];
  const undoLabel = lastDone ? describeChange(lastDone, history.present) : "";
  const redoLabel = nextRedo ? describeChange(history.present, nextRedo) : "";

  const undoChange = () => {
    if (!lastDone) return;
    preview.stop();
    setCue((cue) => cueFor(history.present, lastDone, cue.n + 1));
    setHistory(undo);
    setMessage(`Undid ${undoLabel}. Redo with ⌘/Ctrl Shift Z.`);
  };
  const redoChange = () => {
    if (!nextRedo) return;
    preview.stop();
    setCue((cue) => cueFor(history.present, nextRedo, cue.n + 1));
    setHistory(redo);
    setMessage(`Redid ${redoLabel}.`);
  };

  /** A drag cancelled with Escape: put the pattern back and leave no undo step behind. */
  function cancelDrag(mergeKey: string) {
    preview.stop();
    learnPending.current.clear();
    setHistory((current) => discardMerge(current, mergeKey));
    setMessage("Drag cancelled.");
  }
  // Playback only ever starts here, from a click or a key press, never from an edit.
  const togglePlay = () => {
    if (elapsed !== null) preview.stop();
    else if (check.ok) {
      preview.play(output);
      learnDispatch({ type: "did", action: "started-playback" });
    }
  };

  // Learn: a finished drag counts once the pointer is released.
  useEffect(() => {
    if (learn.lesson === null) return;
    const flush = () => {
      for (const action of learnPending.current) learnDispatch({ type: "did", action });
      learnPending.current.clear();
    };
    window.addEventListener("pointerup", flush);
    return () => window.removeEventListener("pointerup", flush);
  }, [learn.lesson]);

  // Reaching the end of Learn is remembered, so the invitation does not come back.
  useEffect(() => {
    if (learn.lesson === "done") saveLearnProgress(() => window.localStorage, { completed: true, invited: true });
  }, [learn.lesson]);

  function startLearn() {
    const progress = { ...learnProgress, invited: true };
    setLearnProgress(progress);
    saveLearnProgress(() => window.localStorage, progress);
    if (learn.lesson === null) setLearnFrom(history.present);
    learnPending.current.clear();
    learnDispatch({ type: "start" });
  }

  /** Leaves Learn. The pattern made during it stays unless the learner asks for theirs back. */
  function leaveLearn(restore: boolean) {
    if (restore && learnFrom) {
      commit(learnFrom);
      setSelected(0);
      setMessage("Put back what you had before Learn. Undo brings the Learn pattern back.");
    } else if (learn.lesson === "done" || learn.lesson === null) {
      setMessage("");
    } else if (learnFrom && history.present !== learnFrom) {
      setMessage("Left Learn. Undo steps back through it to what you had.");
    }
    if (learn.lesson === "done") {
      setLearnProgress({ completed: true, invited: true });
    }
    setLearnFrom(null);
    learnDispatch({ type: "exit" });
  }

  function dismissInvite() {
    const progress = { ...learnProgress, invited: true };
    setLearnProgress(progress);
    saveLearnProgress(() => window.localStorage, progress);
  }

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
    } else if (event.key === "?" && !typing && !command) {
      event.preventDefault();
      showKeys();
    }
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onShortcut(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  function showHardware() {
    const dialog = hardwareDialog.current;
    if (dialog && !dialog.open) dialog.showModal();
  }

  function showKeys() {
    const dialog = keysDialog.current;
    if (dialog && !dialog.open) dialog.showModal();
  }

  function toggleAdvanced() {
    setAdvanced(!advanced);
    saveFlag(ADVANCED_KEY, !advanced);
  }

  /** A new pattern starts with its name selected, ready to type over. */
  function startNew() {
    open(BLANK, "new");
    requestAnimationFrame(() => nameField.current?.select());
  }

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

  /** Copies text and says so. Resolves to whether it worked, for buttons that confirm in place. */
  async function copy(text: string, what: string): Promise<boolean> {
    const java = what === "Java";
    try {
      await navigator.clipboard.writeText(text);
      setMessage(`${what} copied.`);
      if (java) setCopied("ok");
      if (java && exportTarget === "sdk") learnDispatch({ type: "did", action: "exported" });
      return true;
    } catch {
      setMessage("The browser blocked copying. Use Download instead.");
      if (java) setCopied("failed");
      return false;
    }
  }

  const playing = elapsed !== null;
  const learnLesson = visibleLesson(learn, playing);
  // A quiet first-visit invitation, never a gate: not for anyone who already has saved patterns.
  const showInvite = !learnProgress.invited && !learnProgress.completed && learn.lesson === null && library.patterns.length === 0;
  const outputLabel = OUTPUT_INFO[preview.target.output].label;
  const chosenUnusable = preview.choice !== "auto" && preview.target.output !== preview.choice;
  const lamp = playing ? "live" : chosenUnusable ? "off" : "ready";
  const lampText = playing ? "Playing" : chosenUnusable ? "Not available, using screen" : "Ready";
  const playButton = (extra: string) => (
    <button
      type="button"
      className={`play ${playing ? "" : "primary"} ${extra}`}
      aria-keyshortcuts="Space"
      disabled={!check.ok}
      data-hint={`Plays the pattern on ${outputLabel.toLowerCase()}. Space starts and stops it.`}
      onClick={togglePlay}
    >
      {playing ? "■ Stop" : "▶ Play"}
    </button>
  );

  return (
    <div className="app">
      <header className="masthead">
        <a className="home-link" href="../" data-hint="SIGNAL's homepage.">
          <Wordmark product="Studio" level={playing && activeStep >= 0 ? stepLevel(output.steps[activeStep]) : null} />
        </a>
        <p className="tagline">Feel what your robot knows.</p>
        <p className="lamp" data-state={lamp}>
          <span className="lamp-light" aria-hidden="true" />
          <span className="legend legend-ink">
            {outputLabel} · {lampText}
          </span>
        </p>
        <p className="lab">
          <BitTag value={1} width={22} label="LAB–001" />
          <span className="legend">LAB–001</span>
        </p>
        {showInvite && (
          <p className="learn-invite" role="note">
            <button type="button" className="link" onClick={startLearn}>
              New here? Learn SIGNAL <span className="duration">90 s</span>
            </button>
            <button type="button" className="learn-invite-close" aria-label="No thanks" data-hint="Hides this. Learn stays in Help." onClick={dismissInvite}>
              ×
            </button>
          </p>
        )}
        <HelpMenu learned={learnProgress.completed} onLearn={startLearn} onKeys={showKeys} onHardware={showHardware} />
      </header>

      <main className="workspace">
        <h1 className="visually-hidden">SIGNAL Studio</h1>
        <Library
          groups={PRESET_GROUPS}
          reference={VOCABULARY_GROUP}
          saved={library.patterns}
          current={source.pattern}
          currentName={pattern.name}
          onPick={(next, kind) => {
            open(next, kind);
            learnDispatch({ type: "did", action: "opened-pattern" });
          }}
          onNew={startNew}
          onSave={save}
          onDelete={remove}
        />

        <section className="editor" aria-labelledby="customize-title">
          <div className="editor-head">
            <h2 id="customize-title" className="legend">
              <span className="legend-number">02</span> Customize
            </h2>
            <p className="provenance">
              {isEdited ? (
                <>
                  {source.kind === "new" ? "Edited." : <>Edited from {source.pattern.name}.</>}{" "}
                  <button
                    type="button"
                    className="link"
                    onClick={revert}
                    data-hint="Puts back the pattern as it was opened. Presets themselves never change. Undo reverses this too."
                  >
                    {source.kind === "new" ? "Start over" : "Revert"}
                  </button>
                </>
              ) : null}
            </p>
            <div className="history" role="group" aria-label="History">
              {undoLabel && (
                <span className="history-label" aria-hidden="true">
                  {undoLabel}
                </span>
              )}
              <button
                type="button"
                className="small"
                aria-keyshortcuts="Control+Z Meta+Z"
                aria-label={undoLabel ? `Undo ${undoLabel}` : "Undo"}
                disabled={!lastDone}
                data-hint={`Undo ${undoLabel}. ⌘/Ctrl Z. Every change can be undone, even opening another pattern.`}
                onClick={undoChange}
              >
                ↶ Undo
              </button>
              <button
                type="button"
                className="small"
                aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
                aria-label={redoLabel ? `Redo ${redoLabel}` : "Redo"}
                disabled={!nextRedo}
                data-hint={`Redo ${redoLabel}. ⌘/Ctrl Shift Z.`}
                onClick={redoChange}
              >
                ↷ Redo
              </button>
            </div>
          </div>

          <TitleBlock
            pattern={pattern}
            totalMs={totalDurationMs(pattern)}
            exportedMs={adjustments.speed !== 1 && check.ok ? totalDurationMs(output) : null}
            nameRef={nameField}
            onChange={edit}
          />

          <Timeline
            pattern={pattern}
            played={output}
            linked={linked}
            selected={selected}
            activeStep={activeStep}
            playheadMs={playheadMs}
            elapsedMs={elapsed}
            snapMs={snapMs}
            onSelect={setSelected}
            onChange={edit}
            onCancel={cancelDrag}
            onEditValues={() => document.getElementById(FIRST_STEP_FIELD)?.focus()}
            cue={cue}
            insertPreview={insertPreview}
          />
          {adjustments.intensity !== 1 && (
            <p className="note trim-note">Grey tops are the part Intensity cuts on export.</p>
          )}

          <section className="experience" aria-labelledby="experience-title">
            <h2 id="experience-title" className="legend">
              <span className="legend-number">03</span> Experience
            </h2>
            {playButton("")}
            <PreviewOutput
              capabilities={preview.capabilities}
              choice={preview.choice}
              target={preview.target}
              autoTarget={preview.autoTarget}
              state={preview.state}
              onChoose={preview.choose}
              onFelt={preview.confirmFelt}
            />
            <button
              type="button"
              className="small spatial-toggle"
              aria-expanded={spatial}
              aria-controls="spatial-view"
              data-hint="Show where on a controller each motor is and what it is doing. A simulation."
              onClick={() => {
                setSpatial(!spatial);
                saveFlag(SPATIAL_KEY, !spatial);
                if (!spatial) learnDispatch({ type: "did", action: "opened-spatial" });
              }}
            >
              Spatial view
            </button>
          </section>

          {spatial && (
            <div id="spatial-view">
              <SpatialView played={output} elapsedMs={elapsed} selected={selected} />
            </div>
          )}

          <StepControls
            pattern={pattern}
            played={isAdjusted ? output : null}
            selected={selected}
            linked={linked}
            onSelect={setSelected}
            onChange={edit}
            onPreviewInsert={setInsertPreview}
          />

          <section className="whole" aria-labelledby="whole-title">
            <h3 id="whole-title" className="legend">
              Whole pattern
            </h3>
            <Slider
              label="Intensity"
              min={10}
              max={100}
              step={5}
              value={Math.round(adjustments.intensity * 100)}
              display={`${Math.round(adjustments.intensity * 100)}%`}
              hint="Scales every step's strength on export and playback. The steps keep their own values."
              onChange={(percent) => adjust({ intensity: percent / 100 }, "intensity")}
            />
            <Slider
              label="Speed"
              min={50}
              max={200}
              step={5}
              value={Math.round(adjustments.speed * 100)}
              display={`${adjustments.speed.toFixed(2)}×`}
              hint="Plays every step faster or slower on export and playback. The steps keep their own values."
              onChange={(percent) => adjust({ speed: percent / 100 }, "speed")}
            />
            {isAdjusted && (
              <button type="button" className="link" onClick={() => adjust(NO_ADJUSTMENTS)}>
                Reset
              </button>
            )}
            <button
              type="button"
              className="advanced-toggle"
              aria-expanded={advanced || !linked}
              aria-controls="advanced"
              disabled={!linked}
              data-hint="Separate motors, snapping and keyboard shortcuts."
              onClick={toggleAdvanced}
            >
              Advanced
            </button>
          </section>

          {/* Always mounted, so it can open and close smoothly; inert while closed. */}
          <div className="advanced-frame" data-open={advanced || !linked} inert={!(advanced || !linked)}>
            <section className="advanced" id="advanced" aria-label="Advanced">
              <div className="segmented" role="group" aria-label="Motors">
                <button
                  type="button"
                  aria-pressed={linked}
                  data-hint="One Strength lane drives both motors. Right for most patterns."
                  onClick={() => setMotorMode(false)}
                >
                  Motors together
                </button>
                <button
                  type="button"
                  aria-pressed={!linked}
                  data-hint="A lane and a field per motor. Motor 1 is usually the heavy left one."
                  onClick={() => setMotorMode(true)}
                >
                  Separate
                </button>
              </div>
              <label className="inline-select" data-hint="Drag steps in whole multiples. With snapping on, strength moves in 5% steps.">
                <span className="legend">Snap</span>
                <select value={snapMs} onChange={(event) => setSnapMs(Number(event.target.value))}>
                  {SNAP_CHOICES.map(({ ms, label }) => (
                    <option key={ms} value={ms}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </section>
          </div>
        </section>

        <ExportPanel
          target={exportTarget}
          onTarget={setExportTarget}
          java={java}
          copied={copied}
          className={className}
          registerLine={coreRegisterLine(output)}
          whenLine={coreWhenLine(output)}
          errors={errors}
          onCopy={copy}
          onDownloadJava={() => {
            if (!java) return;
            downloadText(`${className}.java`, java);
            if (!core) learnDispatch({ type: "did", action: "exported" });
          }}
          onCopyJson={() => void copy(serializePattern(output), "JSON")}
          onDownloadJson={() => downloadText(`${className.replace(/(Rumble|Pattern)$/, "")}.signal.json`, serializePattern(output))}
          onImport={(event) => void importJson(event)}
        />
      </main>

      <InfoLine message={message} onKeys={showKeys} />

      {/* Phones only: Export is far down the page, so the two main actions stay in reach. */}
      <div className="dock" role="group" aria-label="Quick actions">
        <p className="dock-message" aria-hidden="true">
          {message}
        </p>
        {playButton("secondary-play")}
        <button
          type="button"
          className="primary copy-java"
          data-copied={copied ?? undefined}
          disabled={java === null}
          onClick={() => java && void copy(java, "Java")}
        >
          {copied === "ok" ? "✓ Copied" : copied === "failed" ? "Copy blocked" : "Copy Java"}
        </button>
      </div>

      <KeysDialog dialogRef={keysDialog} />
      <HardwareDialog dialogRef={hardwareDialog} />

      {learnLesson !== null && (
        <Suspense fallback={null}>
          <Coach
            lesson={learnLesson}
            completed={learn.completed}
            playing={playing}
            spatialOpen={spatial}
            exportTarget={exportTarget}
            canRestore={learnFrom !== null && history.present !== learnFrom && isOwnWork(learnFrom)}
            onNext={() => learnDispatch({ type: "next" })}
            onBack={() => learnDispatch({ type: "back" })}
            onExit={leaveLearn}
            onFinish={() => leaveLearn(false)}
            onRestart={() => learnDispatch({ type: "start" })}
          />
        </Suspense>
      )}
    </div>
  );
}

/** How strongly a step drives the motors, 0 to 1, for the masthead glyph during playback. */
function stepLevel(step: Pattern["steps"][number] | undefined): number {
  return step ? Math.max(step.motor1, step.motor2) : 0;
}

const SPEED_HINT = "Speed is stretching a step past 10 seconds. Raise Speed or shorten the step.";
