import type { Pattern } from "../domain/pattern";

interface Props {
  title: string;
  patterns: readonly Pattern[];
  current: Pattern | null;
  onSelect: (pattern: Pattern) => void;
  onDelete?: (pattern: Pattern) => void;
}

export function PatternList({ title, patterns, current, onSelect, onDelete }: Props) {
  return (
    <section>
      <h2>{title}</h2>
      {patterns.length === 0 && <p className="note">Patterns you save appear here.</p>}
      <ul className="pattern-list">
        {patterns.map((pattern) => (
          <li key={pattern.name}>
            <button
              type="button"
              className="pattern-name"
              aria-pressed={pattern === current}
              title={pattern.description}
              onClick={() => onSelect(pattern)}
            >
              {pattern.name}
            </button>
            {onDelete && (
              <button type="button" aria-label={`Delete ${pattern.name}`} onClick={() => onDelete(pattern)}>
                Delete
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
