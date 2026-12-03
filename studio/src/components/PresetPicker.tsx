import { totalDurationMs, type Pattern } from "../domain/pattern";
import type { PresetGroup } from "../domain/presets";
import { Sparkline } from "./Sparkline";

interface Props {
  groups: readonly PresetGroup[];
  saved: readonly Pattern[];
  current: Pattern;
  onPick: (pattern: Pattern, kind: "preset" | "saved") => void;
  onNew: () => void;
  onDelete: (pattern: Pattern) => void;
}

export function PresetPicker({ groups, saved, current, onPick, onNew, onDelete }: Props) {
  const item = (pattern: Pattern, kind: "preset" | "saved") => (
    <li key={pattern.name} className="preset">
      <button
        type="button"
        className="preset-button"
        aria-pressed={pattern === current}
        title={`${pattern.description} ${totalDurationMs(pattern)} ms.`}
        onClick={() => onPick(pattern, kind)}
      >
        <span className="preset-name">{pattern.name}</span>
        <Sparkline pattern={pattern} />
      </button>
      {kind === "saved" && (
        <button
          type="button"
          className="quiet"
          aria-label={`Delete saved pattern ${pattern.name}`}
          onClick={() => onDelete(pattern)}
        >
          ×
        </button>
      )}
    </li>
  );

  return (
    <div className="picker">
      <button type="button" className="new-pattern" onClick={onNew}>
        New pattern
      </button>
      {groups.map((group) => (
        <div key={group.title} className="preset-group">
          <h3>{group.title}</h3>
          <ul>{group.patterns.map((pattern) => item(pattern, "preset"))}</ul>
        </div>
      ))}
      <div className="preset-group">
        <h3>Saved in this browser</h3>
        {saved.length === 0 ? (
          <p className="note">Nothing yet. Use Save in step 03.</p>
        ) : (
          <ul>{saved.map((pattern) => item(pattern, "saved"))}</ul>
        )}
      </div>
    </div>
  );
}
