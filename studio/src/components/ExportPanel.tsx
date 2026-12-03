import type { ChangeEvent } from "react";

interface Props {
  java: string | null;
  className: string;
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
  const { java, className, errors, message, onCopy } = props;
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
        <button type="button" className="primary big" disabled={!ready} onClick={() => java && onCopy(java, "Java")}>
          Copy Java
        </button>
        <p className="file-name">
          <span className="mono">{className}.java</span>
          <button type="button" className="link" disabled={!ready} onClick={props.onDownloadJava}>
            Download
          </button>
        </p>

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
