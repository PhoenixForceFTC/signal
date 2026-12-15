import { useEffect, useState, type ChangeEvent } from "react";
import { EvidenceTag } from "./Brand";

export type ExportTarget = "sdk" | "core";

interface Props {
  target: ExportTarget;
  onTarget: (target: ExportTarget) => void;
  /** The class for the chosen target, or null while the pattern is invalid. */
  java: string | null;
  /** The result of the last Copy Java, shown on the button for a moment. */
  copied: "ok" | "failed" | null;
  className: string;
  /** SIGNAL Core only: the lines that register and watch the event. */
  registerLine: string;
  whenLine: string;
  errors: readonly string[];
  /** Resolves to whether the copy worked, so a button can confirm it in place. */
  onCopy: (text: string, what: string) => Promise<boolean>;
  onDownloadJava: () => void;
  onCopyJson: () => void;
  onDownloadJson: () => void;
  onImport: (event: ChangeEvent<HTMLInputElement>) => void;
}

export const TEAMCODE_PATH = "TeamCode/src/main/java/org/firstinspires/ftc/teamcode/";

/** 04 Export: one main action, Copy Java, then only the steps the chosen target needs. */
export function ExportPanel(props: Props) {
  const { target, java, copied, className, errors, onCopy } = props;
  const ready = java !== null;
  // Which "Copy line" button just copied, to say so on the button itself for a moment.
  const [copiedLine, setCopiedLine] = useState<string | null>(null);
  useEffect(() => {
    if (copiedLine === null) return;
    const timer = window.setTimeout(() => setCopiedLine(null), 1600);
    return () => window.clearTimeout(timer);
  }, [copiedLine]);
  const copyLine = (line: string) => {
    void onCopy(line, "The line").then((ok) => setCopiedLine(ok ? line : null));
  };
  const lineButton = (line: string) => (
    <button type="button" className="link copy-line" data-copied={copiedLine === line || undefined} onClick={() => copyLine(line)}>
      {copiedLine === line ? "✓ Copied" : "Copy line"}
    </button>
  );
  const call = `gamepad1.runRumbleEffect(${className}.EFFECT);`;

  return (
    <aside className="rail export" aria-labelledby="export-title">
      <div className="rail-head">
        <h2 id="export-title" className="legend">
          <span className="legend-number">04</span> Export
        </h2>
      </div>

      {errors.length > 0 && (
        <ul className="errors" aria-live="polite">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <div className="segmented export-target" role="group" aria-label="Export for">
        <button
          type="button"
          aria-pressed={target === "sdk"}
          data-hint="Plain FTC SDK code. Nothing else to install."
          onClick={() => props.onTarget("sdk")}
        >
          FTC SDK
        </button>
        <button
          type="button"
          aria-pressed={target === "core"}
          data-hint="A SIGNAL Core pattern, with priorities and cooldowns. Needs SIGNAL Core in TeamCode."
          onClick={() => props.onTarget("core")}
        >
          SIGNAL Core
        </button>
      </div>

      <button
        type="button"
        className="primary copy-java"
        disabled={!ready}
        data-copied={copied ?? undefined}
        data-hint="Copies the whole Java file. Paste it into a new file in TeamCode."
        onClick={() => java && void onCopy(java, "Java")}
      >
        {copied === "ok" ? "✓ Copied to clipboard" : copied === "failed" ? "Copy blocked · use Download" : "Copy Java"}
      </button>
      <p className="file-name">
        <span className="data">{className}.java</span>
        <button type="button" className="link" disabled={!ready} onClick={props.onDownloadJava}>
          Download
        </button>
      </p>

      {/* Keyed by target, so switching between FTC SDK and SIGNAL Core swaps the steps visibly. */}
      <ol className="how-to" key={target}>
        <li>
          <span className="how-label">Save it as a new file in</span>
          <code>{TEAMCODE_PATH}</code>
        </li>
        {target === "sdk" ? (
          <li>
            <span className="how-label">Call it once when something happens</span>
            <code>{call}</code>
            {lineButton(call)}
          </li>
        ) : (
          <>
            <li>
              <span className="how-label">Register it once, in init</span>
              <code>{props.registerLine}</code>
              {lineButton(props.registerLine)}
            </li>
            <li>
              <span className="how-label">Pass its condition every loop, then update</span>
              <code>
                {props.whenLine}
                <br />
                signal.update();
              </code>
            </li>
          </>
        )}
      </ol>
      <p className="note">
        {target === "sdk" ? (
          <>FTC SDK 7 or newer. Call it once per event, not on every loop, or it restarts.</>
        ) : (
          <>
            Needs SIGNAL Core copied into TeamCode once, and <span className="data">new Signal(gamepad1)</span> in init.
            See <span className="data">docs/core/installation.md</span>.
          </>
        )}
      </p>
      <p className="export-evidence">
        <EvidenceTag evidence="software">
          {target === "sdk" ? "Compiles. Not yet felt on a robot" : "Unit-tested. Not yet run on a robot"}
        </EvidenceTag>
      </p>

      {ready && (
        <details className="code">
          <summary className="legend">Show the file · {java.trimEnd().split("\n").length} lines</summary>
          <pre tabIndex={0} aria-label="Generated Java">
            {java}
          </pre>
        </details>
      )}

      <section className="pattern-file" aria-labelledby="pattern-file-title">
        <h3 id="pattern-file-title" className="legend">
          Pattern file · .signal.json
        </h3>
        <div className="button-row">
          <button type="button" disabled={!ready} data-hint="Copies SIGNAL JSON, to share or open again later." onClick={props.onCopyJson}>
            Copy JSON
          </button>
          <button type="button" disabled={!ready} onClick={props.onDownloadJson}>
            Download
          </button>
        </div>
        <label className="link file-link" data-hint="Opens a .signal.json file. Undo brings back what you had.">
          Open a pattern file…
          <input className="visually-hidden" type="file" accept=".json,application/json" onChange={props.onImport} />
        </label>
      </section>
    </aside>
  );
}
