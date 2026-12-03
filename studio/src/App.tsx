import { useEffect, useState, type ChangeEvent } from "react";
import { PatternList } from "./components/PatternList";
import { Slider } from "./components/Slider";
import { StepTable } from "./components/StepTable";
import { Timeline } from "./components/Timeline";
import { useControllerStatus, type ControllerStatus } from "./controller";
import { javaClassName, toJava } from "./domain/java";
import { LIMITS, parsePattern, serializePattern, totalDurationMs, validatePattern, type Pattern } from "./domain/pattern";
import { PRESETS } from "./domain/presets";
import { applyAdjustments, NO_ADJUSTMENTS, type Adjustments } from "./domain/transform";
import { downloadText } from "./files";
import { loadPatterns, savePatterns } from "./storage";
import { usePlayback } from "./usePlayback";

const CONTROLLER_HELP: Record<ControllerStatus, string> = {
  unsupported: "This browser cannot rumble controllers. Play still shows the timing.",
  none: "To feel it, connect a controller and press any button on it.",
  "no-rumble": "This controller has no rumble the browser can use. Play still shows the timing.",
  ready: "Controller ready. The browser preview may feel different from the Driver Station.",
};

const browserStorage = () => window.localStorage;
const firstPreset = PRESETS[1] as Pattern;

export function App() {
  const [library, setLibrary] = useState(() => loadPatterns(browserStorage));
  // `loaded` is the pattern as it was opened. Edits replace `pattern`, so comparing them finds changes.
  const [loaded, setLoaded] = useState<Pattern>(firstPreset);
  const [pattern, setPattern] = useState<Pattern>(firstPreset);
  const [adjustments, setAdjustments] = useState<Adjustments>(NO_ADJUSTMENTS);
  const [selected, setSelected] = useState<number | null>(null);
  const [message, setMessage] = useState(library.problem ?? "");
  const controllerStatus = useControllerStatus();
  const { elapsedMs, play, stop } = usePlayback(() =>
    setMessage("The browser could not rumble this controller."),
  );

  const isEdited = pattern !== loaded;
  const isAdjusted = adjustments.intensity !== 1 || adjustments.speed !== 1;

  // Everything leaving Studio (timeline, playback, Java, JSON, saved copies) uses `output`.
  const output = applyAdjustments(pattern, adjustments);
  const check = validatePattern(output);
  const java = check.ok ? toJava(check.pattern) : null;

  useEffect(() => {
    if (!isEdited) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isEdited]);

  function edit(next: Pattern) {
    stop();
    setPattern(next);
    setMessage("");
  }

  function adjust(change: Partial<Adjustments>) {
    stop();
    setAdjustments({ ...adjustments, ...change });
    setMessage("");
  }

  function open(next: Pattern) {
    stop();
    setLoaded(next);
    setPattern(next);
    setAdjustments(NO_ADJUSTMENTS);
    setSelected(null);
  }

  function confirmDiscard(): boolean {
    return !isEdited || window.confirm(`Discard your changes to "${loaded.name}"?`);
  }

  function select(next: Pattern) {
    if (!confirmDiscard()) return;
    open(next);
    setMessage("");
  }

  function save() {
    const existing = library.patterns.find((saved) => saved.name === output.name);
    if (existing && existing !== loaded && !window.confirm(`Replace the saved pattern "${output.name}"?`)) return;

    const patterns = existing
      ? library.patterns.map((saved) => (saved === existing ? output : saved))
      : [...library.patterns, output];
    if (!savePatterns(browserStorage, patterns)) {
      setMessage("Could not save in this browser. Use Export JSON to keep this pattern.");
      return;
    }
    setLibrary({ patterns, problem: null });
    open(output);
    setMessage(`Saved "${output.name}" in this browser.`);
  }

  function remove(target: Pattern) {
    if (!window.confirm(`Delete "${target.name}"? This cannot be undone.`)) return;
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
    const result = parsePattern(await file.text());
    input.value = ""; // Lets the user pick the same file again after fixing it.
    if (!result.ok) {
      setMessage(`Could not import ${file.name}. ${result.errors.slice(0, 3).join(" ")}`);
      return;
    }
    if (!confirmDiscard()) return;
    open(result.pattern);
    setMessage(`Imported "${result.pattern.name}".`);
  }

  async function copyJava(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Java copied.");
    } catch {
      setMessage("The browser blocked copying. Use Download .java instead.");
    }
  }

  return (
    <>
      <header className="masthead">
        <h1>SIGNAL Studio</h1>
        <p>Feel what your robot knows.</p>
        <p className="lab">LAB–001 / 10100 Labs</p>
      </header>

      <main>
        <nav aria-label="Patterns">
          <PatternList title="Presets" patterns={PRESETS} current={loaded} onSelect={select} />
          <PatternList
            title="Saved"
            patterns={library.patterns}
            current={loaded}
            onSelect={select}
            onDelete={remove}
          />
        </nav>

        <div className="editor">
          <section>
            <label>
              <span className="visually-hidden">Pattern name</span>
              <input
                className="name"
                value={pattern.name}
                maxLength={LIMITS.nameLength}
                placeholder="Name this pattern"
                onChange={(event) => edit({ ...pattern, name: event.target.value })}
              />
            </label>
            <label>
              <span className="visually-hidden">Description</span>
              <input
                className="description"
                value={pattern.description}
                maxLength={LIMITS.descriptionLength}
                placeholder="What should the driver understand?"
                onChange={(event) => edit({ ...pattern, description: event.target.value })}
              />
            </label>
            <Timeline pattern={output} elapsedMs={elapsedMs} selected={selected} onSelect={setSelected} />
            <div className="transport">
              {elapsedMs === null ? (
                <button type="button" disabled={!check.ok} onClick={() => play(output)}>
                  Play
                </button>
              ) : (
                <button type="button" onClick={stop}>
                  Stop
                </button>
              )}
              <p className="note">{CONTROLLER_HELP[controllerStatus]}</p>
              <output>{totalDurationMs(output)} ms</output>
            </div>
          </section>

          <section>
            <h2>Whole pattern</h2>
            <div className="adjustments">
              <Slider
                label="Intensity"
                min={10}
                max={100}
                step={5}
                value={Math.round(adjustments.intensity * 100)}
                display={`${Math.round(adjustments.intensity * 100)}%`}
                onChange={(percent) => adjust({ intensity: percent / 100 })}
              />
              <Slider
                label="Speed"
                min={50}
                max={200}
                step={5}
                value={Math.round(adjustments.speed * 100)}
                display={`${adjustments.speed.toFixed(2)}×`}
                onChange={(percent) => adjust({ speed: percent / 100 })}
              />
            </div>
            {isAdjusted && (
              <p className="note">
                Included in the timeline and every export. The steps below keep their original values.{" "}
                <button type="button" onClick={() => adjust(NO_ADJUSTMENTS)}>
                  Reset
                </button>
              </p>
            )}
          </section>

          <StepTable pattern={pattern} selected={selected} onSelect={setSelected} onChange={edit} />
        </div>

        <section className="export" aria-label="Export">
          <h2>FTC Java</h2>
          {java === null ? (
            <ul className="errors">
              {!check.ok && check.errors.map((error) => <li key={error}>{error}</li>)}
              {validatePattern(pattern).ok && <li>Speed is stretching a step past the limit. Raise Speed or shorten the step.</li>}
            </ul>
          ) : (
            <pre tabIndex={0} aria-label="Generated Java">
              {java}
            </pre>
          )}
          <div className="actions">
            <button
              type="button"
              className="primary"
              disabled={java === null}
              onClick={() => java !== null && void copyJava(java)}
            >
              Copy Java
            </button>
            <button
              type="button"
              disabled={java === null}
              onClick={() => java !== null && downloadText(`${javaClassName(output.name)}.java`, java)}
            >
              Download .java
            </button>
          </div>
          <h2>Pattern file</h2>
          <div className="actions">
            <button type="button" disabled={!check.ok} onClick={save}>
              Save in browser
            </button>
            <button
              type="button"
              disabled={!check.ok}
              onClick={() =>
                downloadText(
                  `${javaClassName(output.name).replace(/Rumble$/, "")}.signal.json`,
                  serializePattern(output),
                )
              }
            >
              Export JSON
            </button>
            <label className="button">
              Import JSON
              <input className="visually-hidden" type="file" accept=".json,application/json" onChange={importJson} />
            </label>
          </div>
          <p className="message" role="status">
            {message}
          </p>
        </section>
      </main>
    </>
  );
}
