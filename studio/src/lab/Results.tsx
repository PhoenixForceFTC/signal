import { useState, type ChangeEvent, type CSSProperties } from "react";
import { vocabularyEntry } from "../domain/vocabulary";
import { downloadText } from "../files";
import {
  bySource,
  compareConditions,
  findTrialProblems,
  summarizeReaction,
  summarizeRecognition,
  type Bin,
  type ConfusionMatrix,
  type Stats,
} from "./analytics";
import { analyzeDriverStudy, driverTemplateCsv, METRICS, parseDriverCsv, type DriverStudySummary } from "./driverStudy";
import { PairChart } from "./Charts";
import { sessionsFromJson, sessionsToCsv, sessionsToJson } from "./exports";
import { Chapter, Provenance } from "./Layout";
import type { DataSource, Session } from "./session";
import { syntheticDriverCsv, syntheticSessions } from "./synthetic";

interface Props {
  sessions: readonly Session[];
  knownIds: readonly string[];
  onChange: (sessions: readonly Session[], note: string) => void;
}

const meaning = (id: string) => (id === "unsure" ? "Not sure" : id === "none" ? "No answer" : (vocabularyEntry(id)?.meaning ?? id));
const ms = (value: number | null) => (value === null ? "–" : `${Math.round(value)} ms`);
const pct = (value: number | null) => (value === null ? "–" : `${Math.round(value * 100)}%`);
const num = (value: number | null, digits = 2) => (value === null ? "–" : value.toFixed(digits));

export function Results({ sessions, knownIds, onChange }: Props) {
  const [source, setSource] = useState<DataSource>("measured");
  const [selected, setSelected] = useState<string | null>(null);
  const [conditionA, setConditionA] = useState("A");
  const [conditionB, setConditionB] = useState("B");
  const [driver, setDriver] = useState<{ summary: DriverStudySummary | null; problems: readonly string[]; name: string } | null>(null);
  const [importNote, setImportNote] = useState("");

  const shown = bySource(sessions)[source];
  const session = shown.find((s) => s.sessionId === selected) ?? null;
  const stamp = new Date().toISOString().slice(0, 10);

  async function importSessions(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const result = sessionsFromJson(file.size > 20_000_000 ? "" : await file.text());
    const ids = new Set(sessions.map((s) => s.sessionId));
    const fresh = result.sessions.filter((s) => !ids.has(s.sessionId));
    setImportNote([`Imported ${fresh.length} session(s).`, fresh.length < result.sessions.length ? "Sessions already here were skipped." : "", ...result.problems].join(" "));
    if (fresh.length > 0) onChange([...sessions, ...fresh], `Imported ${fresh.length} session(s) from ${file.name}.`);
  }

  async function importDriver(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    showDriver(await file.text(), file.name);
  }

  function showDriver(text: string, name: string) {
    const parsed = parseDriverCsv(text);
    const mixed = parsed.problems.some((problem) => problem.startsWith("The file mixes"));
    setDriver({ summary: parsed.runs.length === 0 || mixed ? null : analyzeDriverStudy(parsed.runs), problems: parsed.problems, name });
  }

  function remove(target: Session) {
    if (!window.confirm(`Delete session ${target.sessionId}? Export it first if you need it. This cannot be undone.`)) return;
    setSelected(null);
    onChange(sessions.filter((s) => s !== target), `Deleted session ${target.sessionId}.`);
  }

  function summaryJson(): string {
    const summaries = shown.map((s) => ({
      sessionId: s.sessionId,
      kind: s.kind,
      participantId: s.participantId,
      condition: s.condition,
      controllerModel: s.controllerModel,
      summary: s.kind === "recognition" ? summarizeRecognition(s, knownIds) : summarizeReaction(s, knownIds),
      problems: findTrialProblems(s, knownIds),
    }));
    return (
      JSON.stringify(
        {
          format: "signal-lab-summary",
          dataSource: source,
          note: "Descriptive statistics only. No significance tests. Small samples are exploratory.",
          sessions: summaries,
        },
        null,
        2,
      ) + "\n"
    );
  }

  const conditions = [...new Set(shown.map((s) => s.condition))].sort();
  const comparisons = (["recognition", "reaction"] as const)
    .map((kind) => ({ kind, rows: compareConditions(shown, kind, conditionA, conditionB, knownIds) }))
    .filter(({ rows }) => rows.length > 0);

  return (
    <div className="lab-results">
      <Chapter
        id="sessions-title"
        number="01"
        title="Sessions"
        source={source}
        note="Measured and synthetic data are never mixed: pick one. Exports carry the same label."
      >
      <div className="button-row lab-toolbar">
        <div className="segmented" role="group" aria-label="Data source">
          <button type="button" aria-pressed={source === "measured"} onClick={() => { setSource("measured"); setSelected(null); }}>
            Measured ({bySource(sessions).measured.length})
          </button>
          <button type="button" aria-pressed={source === "synthetic"} onClick={() => { setSource("synthetic"); setSelected(null); }}>
            Synthetic ({bySource(sessions).synthetic.length})
          </button>
        </div>
        <span className="divider" />
        <button type="button" disabled={shown.length === 0} onClick={() => downloadText(`signal-lab-${source}-trials-${stamp}.csv`, sessionsToCsv(shown))}>
          Export trials CSV
        </button>
        <button type="button" disabled={shown.length === 0} onClick={() => downloadText(`signal-lab-${source}-sessions-${stamp}.json`, sessionsToJson(shown))}>
          Export sessions JSON
        </button>
        <button type="button" disabled={shown.length === 0} onClick={() => downloadText(`signal-lab-${source}-summary-${stamp}.json`, summaryJson())}>
          Export summary
        </button>
        <label className="button">
          Import sessions JSON
          <input className="visually-hidden" type="file" accept=".json,application/json" onChange={(event) => void importSessions(event)} />
        </label>
      </div>
      {importNote && <p className="note">{importNote}</p>}

      {source === "synthetic" && (
        <p className="lab-synthetic" role="note">
          <b>Synthetic data.</b> Made up to try the analysis screens, with no difference built in between conditions. Never
          report it as a result.{" "}
          {shown.length === 0 ? (
            <button type="button" className="link" onClick={() => onChange([...sessions, ...syntheticSessions(knownIds.slice(0, 4))], "Added synthetic demonstration sessions.")}>
              Add synthetic sessions
            </button>
          ) : (
            <button type="button" className="link" onClick={() => onChange(sessions.filter((s) => s.dataSource !== "synthetic"), "Removed synthetic sessions.")}>
              Remove synthetic sessions
            </button>
          )}
        </p>
      )}

      {shown.length === 0 ? (
        <p className="lab-empty">
          {source === "measured" ? "No measured sessions yet. Run a test, or import sessions JSON." : "No synthetic sessions."}
        </p>
      ) : (
        <table className="lab-table">
          <thead>
            <tr>
              <th>Session</th>
              <th>Test</th>
              <th>Participant</th>
              <th>Condition</th>
              <th>Controller</th>
              <th className="numeric">Result</th>
              <th className="numeric">Data problems</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.sessionId} aria-selected={s.sessionId === selected}>
                <td>
                  <button type="button" className="link" onClick={() => setSelected(s.sessionId === selected ? null : s.sessionId)}>
                    {s.sessionId}
                  </button>
                </td>
                <td>{s.kind}</td>
                <td>{s.participantId}</td>
                <td>{s.condition}</td>
                <td>{s.controllerModel}</td>
                <td className="numeric">
                  {s.kind === "recognition"
                    ? `${pct(summarizeRecognition(s, knownIds).accuracy)} correct`
                    : `median ${ms(summarizeReaction(s, knownIds).times.median)}`}
                </td>
                <td className="numeric" data-problems={findTrialProblems(s, knownIds).length > 0 || undefined}>
                  {findTrialProblems(s, knownIds).length}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {session && <SessionDetail session={session} knownIds={knownIds} onDelete={() => remove(session)} />}
      </Chapter>

      {shown.length > 0 && (
        <Chapter
          id="compare-title"
          number="02"
          title="Compare conditions"
          source={source}
          note="Median response time per participant in two conditions, correct answers only for recognition. Each participant is compared with themselves. Descriptive only."
        >
          <div className="button-row">
            <label className="lab-inline">
              From <input value={conditionA} list="lab-conditions" onChange={(event) => setConditionA(event.target.value)} size={8} />
            </label>
            <label className="lab-inline">
              to <input value={conditionB} list="lab-conditions" onChange={(event) => setConditionB(event.target.value)} size={8} />
            </label>
            <datalist id="lab-conditions">
              {conditions.map((condition) => (
                <option key={condition} value={condition} />
              ))}
            </datalist>
          </div>
          {comparisons.length === 0 && (
            <p className="lab-empty">
              No participant has sessions in both “{conditionA}” and “{conditionB}”. Conditions here: {conditions.join(", ") || "none"}.
            </p>
          )}
          {comparisons.map(({ kind, rows }) => (
            <div key={kind} className="lab-figure-pair">
              <PairChart
                title={kind === "recognition" ? "Recognition: median time, correct answers" : "Reaction: median time from dispatch"}
                rows={rows.map((row) => ({ label: row.participantId, a: row.before, b: row.after }))}
                aLabel={conditionA}
                bLabel={conditionB}
                format={(value) => `${Math.round(value)}`}
                formatDifference={(difference) => `${difference > 0 ? "+" : ""}${Math.round(difference)} ms`}
              />
              <table className="lab-table">
                <caption>{kind}, in milliseconds</caption>
                <thead>
                  <tr>
                    <th>Participant</th>
                    <th className="numeric">{conditionA}</th>
                    <th className="numeric">{conditionB}</th>
                    <th className="numeric">Difference</th>
                    <th className="numeric">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.participantId}>
                      <td>{row.participantId}</td>
                      <td className="numeric">{ms(row.before)}</td>
                      <td className="numeric">{ms(row.after)}</td>
                      <td className="numeric">{ms(row.difference)}</td>
                      <td className="numeric">{row.percent === null ? "–" : `${row.percent.toFixed(1)}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </Chapter>
      )}

      <Chapter
        id="driver-title"
        number={shown.length > 0 ? "03" : "02"}
        title="Driver experiment"
        source={driver?.summary?.dataSource ?? null}
        note="The run log from the A/B driver experiment, one row per run. Primary outcome: miss rate. Each driver is compared with themselves; results are descriptive and exploratory."
      >
        <div className="button-row">
          <label className="button">
            Load driver study CSV
            <input className="visually-hidden" type="file" accept=".csv,text/csv" onChange={(event) => void importDriver(event)} />
          </label>
          <button type="button" onClick={() => downloadText("driver-study-template.csv", driverTemplateCsv())}>
            Download template
          </button>
          <button type="button" className="quiet" onClick={() => showDriver(syntheticDriverCsv(), "synthetic example")}>
            Show synthetic example
          </button>
        </div>
        {driver && <DriverResults {...driver} />}
      </Chapter>
    </div>
  );
}

function SessionDetail({ session, knownIds, onDelete }: { session: Session; knownIds: readonly string[]; onDelete: () => void }) {
  const problems = findTrialProblems(session, knownIds);
  return (
    <section className="lab-detail" aria-label={`Session ${session.sessionId}`}>
      <h3 className="lab-detail-title">
        {session.sessionId} · {session.participantId} · {session.condition}
        <Provenance source={session.dataSource} compact />
      </h3>
      <p className="note">
        {session.kind} · {session.controllerModel} · {session.output} · seed {session.seed} · {session.startedAt}
        {session.feedback && <> · Comments: “{session.feedback}”</>}
      </p>
      {session.kind === "recognition" ? <RecognitionDetail session={session} knownIds={knownIds} /> : <ReactionDetail session={session} knownIds={knownIds} />}
      <h4>Data problems</h4>
      {problems.length === 0 ? (
        <p className="note">None found.</p>
      ) : (
        <ul className="errors">
          {problems.map((problem, i) => (
            <li key={i}>
              {problem.trial === null ? "Session" : `Trial ${problem.trial}`}: {problem.message}
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="quiet" onClick={onDelete}>
        Delete session…
      </button>
    </section>
  );
}

function RecognitionDetail({ session, knownIds }: { session: Session; knownIds: readonly string[] }) {
  const summary = summarizeRecognition(session, knownIds);
  return (
    <>
      <p>
        <b>{pct(summary.accuracy)}</b> correct ({summary.correct} of {summary.trials} test trials; {summary.excluded} excluded).
      </p>
      <StatsLine label="Response time, correct answers" stats={summary.correctTimes} />
      <Matrix matrix={summary.matrix} />
    </>
  );
}

function ReactionDetail({ session, knownIds }: { session: Session; knownIds: readonly string[] }) {
  const summary = summarizeReaction(session, knownIds);
  return (
    <>
      <StatsLine label="Response time from dispatch" stats={summary.times} />
      <p className="note">
        {summary.early} early press(es), {summary.timeouts} miss(es), {summary.excluded} test trial(s) not used for timing.
      </p>
      <Distribution bins={summary.distribution} />
    </>
  );
}

function StatsLine({ label, stats }: { label: string; stats: Stats }) {
  return (
    <p className="mono lab-stats">
      {label}: n {stats.n} · mean {ms(stats.mean)} · median {ms(stats.median)} · SD {ms(stats.sd)} · range {ms(stats.min)}–{ms(stats.max)}
    </p>
  );
}

/**
 * The confusion matrix as a heat map: each cell is shaded by its share of the row (what was
 * presented), so confusions stand out wherever they are, not only the correct diagonal.
 */
function Matrix({ matrix }: { matrix: ConfusionMatrix }) {
  const shade = (row: number, column: number) => {
    const counts = matrix.counts[row] ?? [];
    const total = counts.reduce((sum, count) => sum + count, 0);
    return total === 0 ? 0 : (counts[column] ?? 0) / total;
  };
  return (
    <table className="lab-table lab-matrix">
      <caption>
        Confusion matrix: rows are what was presented, columns what was answered.{" "}
        <span className="lab-matrix-key" aria-hidden="true">
          Share of the row <i style={{ opacity: 0.1 }} /> <i style={{ opacity: 0.45 }} /> <i style={{ opacity: 0.85 }} />
        </span>
      </caption>
      <thead>
        <tr>
          <th />
          {matrix.responses.map((id) => (
            <th key={id} scope="col">
              {meaning(id)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {matrix.presented.map((id, row) => (
          <tr key={id}>
            <th scope="row">{meaning(id)}</th>
            {matrix.responses.map((answer, column) => {
              const share = shade(row, column);
              return (
                <td
                  key={answer}
                  className="numeric"
                  data-correct={answer === id || undefined}
                  data-dark={share > 0.5 || undefined}
                  style={{ "--share": share.toFixed(3) } as CSSProperties}
                >
                  {matrix.counts[row]?.[column] ?? 0}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Distribution({ bins }: { bins: readonly Bin[] }) {
  const most = Math.max(1, ...bins.map((bin) => bin.count));
  if (bins.length === 0) return null;
  return (
    <table className="lab-table lab-distribution">
      <caption>Distribution of usable response times</caption>
      <tbody>
        {bins.map((bin) => (
          <tr key={bin.from}>
            <th scope="row" className="mono">
              {bin.from}–{bin.to} ms
            </th>
            <td>
              <span className="lab-bar" style={{ width: `${(bin.count / most) * 100}%` }} />
            </td>
            <td className="numeric">{bin.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function DriverResults({ summary, problems, name }: { summary: DriverStudySummary | null; problems: readonly string[]; name: string }) {
  return (
    <div className="lab-driver">
      <p className="note">From {name}.</p>
      {summary?.dataSource === "synthetic" && (
        <p className="lab-synthetic" role="note">
          <b>Synthetic data.</b> No difference between conditions is built in. Never report it as a result.
        </p>
      )}
      {problems.length > 0 && (
        <ul className="errors">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
      {summary && (
        <>
          <p className="note">
            {summary.participants.length} participant(s): {summary.orderCounts.AB} in order AB, {summary.orderCounts.BA} in BA.{" "}
            {summary.practiceRuns} practice run(s) and {summary.technicalFailures} run(s) with a technical failure left out.
            Preference: A {summary.preferences.A}, B {summary.preferences.B}, none {summary.preferences.none}, not asked{" "}
            {summary.preferences["not asked"]}.
          </p>
          <PairChart
            title="Miss rate per driver, test runs (primary outcome)"
            rows={summary.participants.map((p) => ({ label: p.participantId, a: p.a.missRate, b: p.b.missRate }))}
            aLabel="A"
            bLabel="B"
            format={(value) => `${Math.round(value * 100)}%`}
            formatDifference={(difference) => `${difference > 0 ? "+" : ""}${Math.round(difference * 100)} pts`}
          />
          <table className="lab-table">
            <caption>Each participant, test runs only (B − A)</caption>
            <thead>
              <tr>
                <th>Participant</th>
                <th>Order</th>
                {METRICS.map((metric) => (
                  <th key={metric.id} className="numeric">
                    {metric.label}
                    {metric.primary && " (primary)"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {summary.participants.map((p) => (
                <tr key={p.participantId}>
                  <td>{p.participantId}</td>
                  <td>{p.order}</td>
                  {METRICS.map((metric) => (
                    <td key={metric.id} className="numeric">
                      {num(p.a[metric.id])} → {num(p.b[metric.id])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <table className="lab-table">
            <caption>Across participants (B − A per participant)</caption>
            <thead>
              <tr>
                <th>Measure</th>
                <th className="numeric">Pairs</th>
                <th className="numeric">Mean difference</th>
                <th className="numeric">Median difference</th>
                <th className="numeric">Better with B / A / same</th>
                <th className="numeric">Mean difference, AB / BA</th>
              </tr>
            </thead>
            <tbody>
              {summary.metrics.map((metric) => (
                <tr key={metric.metric}>
                  <td>{METRICS.find((m) => m.id === metric.metric)?.label}</td>
                  <td className="numeric">{metric.paired}</td>
                  <td className="numeric">{num(metric.differences.mean, 3)}</td>
                  <td className="numeric">{num(metric.differences.median, 3)}</td>
                  <td className="numeric">
                    {metric.betterWithB} / {metric.betterWithA} / {metric.same}
                  </td>
                  <td className="numeric">
                    {num(metric.meanDifferenceByOrder.AB, 3)} / {num(metric.meanDifferenceByOrder.BA, 3)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">
            Counts of participants who did better or worse are not a test of significance. With few drivers, treat any
            difference as a question for a larger study, not as evidence that SIGNAL helps.
          </p>
        </>
      )}
    </div>
  );
}
