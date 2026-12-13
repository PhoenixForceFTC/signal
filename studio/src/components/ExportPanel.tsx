import type { ChangeEvent } from "react";

export type ExportTarget = "sdk" | "core";

interface Props {
  target: ExportTarget;
  onTarget: (target: ExportTarget) => void;
  /** The class for the chosen target, or null while the pattern is invalid. */
  java: string | null;
  className: string;
  /** SIGNAL Core only: the lines that register and watch the event. */
  registerLine: string;
  whenLine: string;
  errors: readonly string[];
  message: string;
  onCopy: (text: string, what: string) => void;
  onDownloadJava: () => void;
  onCopyJson: () => void;
  onDownloadJson: () => void;
  onImport: (event: ChangeEvent<HTMLInputElement>) => void;
  onSave: () => void;
}

export const TEAMCODE_PATH = "TeamCode/src/main/java/org/firstinspires/ftc/teamcode/";

export function ExportPanel(props: Props) {
  const { target, java, className, errors, message, onCopy } = props;
  const ready = java !== null;
  const call = `gamepad1.runRumbleEffect(${className}.EFFECT);`;

  return (
    <div className="export-panel">
      {errors.length > 0 && (
        <ul className="errors" aria-live="polite">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <div className="java">
        <div className="segmented export-target" role="group" aria-label="Export for">
          <button type="button" aria-pressed={target === "sdk"} onClick={() => props.onTarget("sdk")}>
            FTC SDK only
          </button>
          <button type="button" aria-pressed={target === "core"} onClick={() => props.onTarget("core")}>
            SIGNAL Core
          </button>
        </div>
        <button type="button" className="primary big" disabled={!ready} onClick={() => java && onCopy(java, "Java")}>
          Copy Java
        </button>
        <p className="file-name">
          <span className="mono">{className}.java</span>
          <button type="button" className="link" disabled={!ready} onClick={props.onDownloadJava}>
            Download
          </button>
        </p>

        {target === "sdk" ? (
          <>
            <ol className="how-to">
              <li>
                <span className="how-label">Save it as a new file in</span>
                <code>{TEAMCODE_PATH}</code>
              </li>
              <li>
                <span className="how-label">Play it when something happens</span>
                <code>{call}</code>
                <button type="button" className="link" onClick={() => onCopy(call, "The line")}>
                  Copy line
                </button>
              </li>
            </ol>
            <p className="note">
              Uses only the FTC SDK (version 7 or newer). No SIGNAL library is needed. Call it once per event,
              not on every loop, or it restarts.
            </p>
          </>
        ) : (
          <>
            <ol className="how-to">
              <li>
                <span className="how-label">Save it as a new file in</span>
                <code>{TEAMCODE_PATH}</code>
              </li>
              <li>
                <span className="how-label">Register it once, in init</span>
                <code>{props.registerLine}</code>
                <button type="button" className="link" onClick={() => onCopy(props.registerLine, "The line")}>
                  Copy line
                </button>
              </li>
              <li>
                <span className="how-label">Pass its condition every loop, then call update</span>
                <code>
                  {props.whenLine}
                  <br />
                  signal.update();
                </code>
              </li>
            </ol>
            <p className="note">
              Needs SIGNAL Core copied into TeamCode once, and <span className="mono">new Signal(gamepad1)</span> in
              init. It plays only when the condition turns true, and handles priority and cooldowns. See{" "}
              <span className="mono">docs/core/installation.md</span>.
            </p>
          </>
        )}

        {ready && (
          <details className="code">
            <summary>Show the generated file ({java.trimEnd().split("\n").length} lines)</summary>
            <pre tabIndex={0} aria-label="Generated Java">
              {java}
            </pre>
          </details>
        )}
      </div>

      <div className="json">
        <h3>Pattern file</h3>
        <p className="note">SIGNAL JSON, to share, back up or open again later.</p>
        <div className="button-row">
          <button type="button" disabled={!ready} onClick={props.onCopyJson}>
            Copy JSON
          </button>
          <button type="button" disabled={!ready} onClick={props.onDownloadJson}>
            Download JSON
          </button>
          <label className="button">
            Import JSON
            <input
              className="visually-hidden"
              type="file"
              accept=".json,application/json"
              onChange={props.onImport}
            />
          </label>
          <button type="button" disabled={!ready} onClick={props.onSave}>
            Save in browser
          </button>
        </div>
      </div>

      <p className="message" role="status">
        {message}
      </p>
    </div>
  );
}
