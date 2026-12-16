import { useEffect, useState, useSyncExternalStore } from "react";
import { Tag, Wordmark } from "../components/Brand";
import { VOCABULARY } from "../domain/vocabulary";
import { createBrowserEngine, readCapabilities, subscribeToHardware } from "../preview/browser";
import type { Target } from "../preview/types";
import { planTrials, type PlannedTrial } from "./plan";
import { newSeed } from "./random";
import { Chapter } from "./Layout";
import { Results } from "./Results";
import {
  checkIdentity,
  checkSettings,
  CONTROLLER_MODELS,
  DEFAULT_SETTINGS,
  LIMITS,
  newSessionId,
  nextParticipantId,
  type Output,
  type Session,
  type Settings,
  type TestKind,
  type Trial,
} from "./session";
import { loadSessions, saveSessions } from "./storage";
import { TrialRunner } from "./TrialRunner";

const browserStorage = () => window.localStorage;
const KNOWN_IDS = VOCABULARY.map((entry) => entry.id);
const DEFAULT_TIMEOUT: Record<TestKind, number> = { recognition: 6000, reaction: 2000 };

const OUTPUTS: readonly { id: Output; label: string; note: string }[] = [
  { id: "controller", label: "Controller", note: "A gamepad with rumble, connected to this computer." },
  { id: "vibration", label: "Phone vibration", note: "Android browsers only. One motor, on or off." },
  { id: "sound", label: "Sound (rehearsal only)", note: "Not haptic. Use only to rehearse the procedure." },
];

interface Running {
  readonly session: Omit<Session, "trials" | "feedback">;
  readonly plan: readonly PlannedTrial[];
  readonly target: Target;
}

/**
 * SIGNAL Lab: an internal research and diagnostics page, separate from the pattern editor.
 * Everything stays in this browser: no accounts, no servers, no analytics.
 */
export function LabApp() {
  const [stored, setStored] = useState(() => loadSessions(browserStorage));
  const sessions = stored.sessions;
  const [tab, setTab] = useState<"test" | "results">("test");
  const [message, setMessage] = useState(stored.problem ?? "");
  const [engine] = useState(createBrowserEngine);
  const capabilities = useSyncExternalStore(subscribeToHardware, readCapabilities);

  const [kind, setKind] = useState<TestKind>("recognition");
  const [participantId, setParticipantId] = useState(() => nextParticipantId(sessions.map((s) => s.participantId)));
  const [condition, setCondition] = useState("pilot");
  const [controllerModel, setControllerModel] = useState("");
  const [output, setOutput] = useState<Output>("controller");
  const [settings, setSettings] = useState<Settings>({ ...DEFAULT_SETTINGS, patternIds: KNOWN_IDS, timeoutMs: DEFAULT_TIMEOUT.recognition });
  const [seedText, setSeedText] = useState("");

  const [running, setRunning] = useState<Running | null>(null);
  const [finished, setFinished] = useState<{ session: Omit<Session, "feedback">; aborted: boolean } | null>(null);
  const [feedback, setFeedback] = useState("");

  useEffect(() => () => engine.stop(), [engine]);

  const capability = capabilities[output];
  const problems = [
    ...checkIdentity(participantId, condition, controllerModel),
    ...checkSettings(kind, settings, KNOWN_IDS),
    ...(capability.usable ? [] : [`${OUTPUTS.find((o) => o.id === output)?.label}: ${capability.status}`]),
    ...(seedText !== "" && !/^\d{1,10}$/.test(seedText) ? ["The seed must be a whole number, or empty for a random one."] : []),
  ];

  function persist(next: readonly Session[], note: string) {
    if (!saveSessions(browserStorage, next)) {
      setMessage("This browser refused to save. Export the data now so it is not lost.");
    } else {
      setMessage(note);
    }
    setStored({ sessions: next, problem: null });
  }

  function chooseKind(next: TestKind) {
    setKind(next);
    setSettings({ ...settings, timeoutMs: DEFAULT_TIMEOUT[next] });
  }

  function togglePattern(id: string) {
    const ids = settings.patternIds.includes(id) ? settings.patternIds.filter((p) => p !== id) : [...settings.patternIds, id];
    setSettings({ ...settings, patternIds: KNOWN_IDS.filter((known) => ids.includes(known)) });
  }

  function start() {
    const seed = seedText === "" ? newSeed() : Number(seedText) >>> 0;
    const startedAt = new Date();
    setRunning({
      session: {
        schema: "signal-lab-session",
        schemaVersion: 1,
        sessionId: newSessionId(seed, startedAt),
        kind,
        dataSource: "measured",
        participantId: participantId.toUpperCase(),
        condition: condition.trim(),
        controllerModel,
        output,
        seed,
        startedAt: startedAt.toISOString(),
        settings,
      },
      plan: planTrials(kind, settings, seed),
      target: { output, device: capability.device, note: "" },
    });
    setMessage("");
  }

  function done(trials: Trial[], aborted: boolean) {
    if (!running) return;
    const completed = trials.length;
    const remaining = running.plan.slice(completed).map(
      (planned): Trial => ({
        ...planned,
        response: null,
        correct: null,
        responseTimeMs: null,
        status: "aborted",
        input: "none",
        delivery: "unknown",
      }),
    );
    setFinished({ session: { ...running.session, trials: [...trials, ...remaining] }, aborted });
    setRunning(null);
    setFeedback("");
  }

  function keep(save: boolean) {
    if (!finished) return;
    if (save) {
      const session: Session = { ...finished.session, feedback: feedback.trim().slice(0, LIMITS.feedbackLength) };
      persist([...sessions, session], `Saved session ${session.sessionId}.`);
      setParticipantId(nextParticipantId([...sessions, session].map((s) => s.participantId)));
    } else {
      setMessage("Session discarded.");
    }
    setFinished(null);
  }

  if (running) {
    return (
      <main className="lab">
        <h1 className="visually-hidden">SIGNAL Lab trial</h1>
        <TrialRunner
          kind={running.session.kind}
          plan={running.plan}
          settings={running.session.settings}
          engine={engine}
          target={running.target}
          choices={VOCABULARY.filter((entry) => running.session.settings.patternIds.includes(entry.id))}
          onDone={done}
        />
      </main>
    );
  }

  return (
    <>
      <header className="masthead lab-masthead">
        <Wordmark product="Lab" />
        <Tag>Experimental</Tag>
        <p className="tagline">Research and diagnostics for tactile patterns. Not needed to make one.</p>
        <p className="lab-back">
          <a href="./studio/">← Back to Studio</a>
        </p>
      </header>

      <main className="lab">
        <h1 className="visually-hidden">SIGNAL Lab</h1>
        <aside className="lab-notice" aria-label="Before you test">
          <p>
            <span className="legend legend-ink">Before testing anyone</span>
            Get your mentor's approval and each participant's informed consent (and a
            parent or guardian's for minors). Use anonymous codes such as P07, never names. Data stays in this browser
            until you export it. See <code>docs/research/driver-experiment-protocol.md</code>.
          </p>
          <p>
            <span className="legend legend-ink">About the times</span>
            They run from software dispatch (Lab asking the browser to play) to the response. They
            include unknown delays in the browser, the connection and the motor, and do not measure when vibration
            physically began. Compare them only within the same setup.
          </p>
        </aside>

        <div className="segmented lab-tabs" role="group" aria-label="Lab sections">
          <button type="button" aria-pressed={tab === "test"} onClick={() => setTab("test")}>
            Run a test
          </button>
          <button type="button" aria-pressed={tab === "results"} onClick={() => setTab("results")}>
            Results and data ({sessions.length})
          </button>
        </div>

        {message && (
          <p className="lab-message" role="status">
            {message}
          </p>
        )}

        {finished && (
          <Chapter
            id="finish-title"
            number="01"
            title={finished.aborted ? "Session stopped" : "Session complete"}
            source={finished.session.dataSource}
            note={
              <>
                {finished.session.trials.filter((t) => t.status !== "aborted").length} of {finished.session.trials.length} trials run.{" "}
                {finished.aborted && "Trials not run are saved as aborted and are never analysed."}
              </>
            }
          >
            <label className="lab-field">
              Participant comments (optional, no names or personal details)
              <textarea
                value={feedback}
                maxLength={LIMITS.feedbackLength}
                rows={3}
                onChange={(event) => setFeedback(event.target.value)}
              />
            </label>
            <div className="button-row">
              <button type="button" className="primary" onClick={() => keep(true)}>
                Save session
              </button>
              <button type="button" onClick={() => keep(false)}>
                Discard
              </button>
            </div>
          </Chapter>
        )}

        {tab === "test" && !finished && (
          <Chapter
            id="setup-title"
            number="01"
            title="New session"
            note="One participant, one test, one condition. Lab plays the patterns in a seeded random order and records every answer."
          >

            <fieldset>
              <legend>Test</legend>
              <div className="segmented" role="group" aria-label="Test">
                <button type="button" aria-pressed={kind === "recognition"} onClick={() => chooseKind("recognition")}>
                  Pattern recognition
                </button>
                <button type="button" aria-pressed={kind === "reaction"} onClick={() => chooseKind("reaction")}>
                  Reaction time
                </button>
              </div>
              <p className="note">
                {kind === "recognition"
                  ? "Plays a hidden pattern; the participant picks its meaning. Measures accuracy, confusions and response time."
                  : "After a random wait, plays a pattern; the participant presses as soon as they feel it. Early presses and misses are recorded."}
              </p>
            </fieldset>

            <fieldset className="lab-grid">
              <legend>Who and how</legend>
              <label className="lab-field">
                Participant code
                <span className="button-row">
                  <input value={participantId} onChange={(event) => setParticipantId(event.target.value.trim())} />
                  <button type="button" onClick={() => setParticipantId(nextParticipantId(sessions.map((s) => s.participantId)))}>
                    Next free code
                  </button>
                </span>
              </label>
              <label className="lab-field">
                Condition
                <input value={condition} maxLength={LIMITS.conditionLength} onChange={(event) => setCondition(event.target.value)} />
              </label>
              <label className="lab-field">
                Controller model
                <select value={controllerModel} onChange={(event) => setControllerModel(event.target.value)}>
                  <option value="">Choose…</option>
                  {CONTROLLER_MODELS.map((model) => (
                    <option key={model}>{model}</option>
                  ))}
                </select>
              </label>
              <label className="lab-field">
                Output
                <select value={output} onChange={(event) => setOutput(event.target.value as Output)}>
                  {OUTPUTS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <span className="note">
                  {OUTPUTS.find((o) => o.id === output)?.note} {capability.status}
                </span>
              </label>
            </fieldset>

            <fieldset>
              <legend>Patterns (SIGNAL tactile vocabulary)</legend>
              <ul className="lab-patterns">
                {VOCABULARY.map((entry) => (
                  <li key={entry.id}>
                    <label>
                      <input type="checkbox" checked={settings.patternIds.includes(entry.id)} onChange={() => togglePattern(entry.id)} />{" "}
                      {entry.meaning}
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>

            <fieldset className="lab-grid">
              <legend>Trials</legend>
              <NumberSetting
                label={kind === "recognition" ? "Repetitions of each pattern" : "Test trials"}
                value={settings.repetitions}
                onChange={(repetitions) => setSettings({ ...settings, repetitions })}
              />
              <NumberSetting label="Practice trials" value={settings.practiceTrials} onChange={(practiceTrials) => setSettings({ ...settings, practiceTrials })} />
              <NumberSetting label="Timeout (ms)" value={settings.timeoutMs} onChange={(timeoutMs) => setSettings({ ...settings, timeoutMs })} />
              {kind === "reaction" && (
                <>
                  <NumberSetting label="Shortest wait (ms)" value={settings.foreperiodMinMs} onChange={(foreperiodMinMs) => setSettings({ ...settings, foreperiodMinMs })} />
                  <NumberSetting label="Longest wait (ms)" value={settings.foreperiodMaxMs} onChange={(foreperiodMaxMs) => setSettings({ ...settings, foreperiodMaxMs })} />
                </>
              )}
              <label className="lab-field">
                Seed (empty: random)
                <input value={seedText} inputMode="numeric" onChange={(event) => setSeedText(event.target.value.trim())} />
              </label>
            </fieldset>

            {problems.length > 0 && (
              <ul className="errors">
                {problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            )}
            <button type="button" className="primary lab-start" disabled={problems.length > 0} onClick={start}>
              Start session
            </button>
          </Chapter>
        )}

        {tab === "results" && !finished && <Results sessions={sessions} knownIds={KNOWN_IDS} onChange={persist} />}
      </main>
    </>
  );
}

function NumberSetting({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="lab-field">
      {label}
      <input type="number" value={Number.isFinite(value) ? value : ""} onChange={(event) => onChange(Math.round(Number(event.target.value)))} />
    </label>
  );
}
