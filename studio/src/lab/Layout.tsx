import type { ReactNode } from "react";
import type { DataSource } from "./session";

/**
 * Lab's page structure: numbered chapters with a side head, like a lab notebook or a paper.
 * A chapter that shows synthetic data is hatched down its edge and says so in its head, so a
 * screenshot of any part of it still carries the warning.
 */
export function Chapter({
  id,
  number,
  title,
  note,
  source,
  children,
}: {
  id: string;
  number: string;
  title: string;
  note?: ReactNode;
  /** Where the data shown comes from, when the chapter shows data. */
  source?: DataSource | null;
  children: ReactNode;
}) {
  return (
    <section className="lab-chapter" data-source={source ?? undefined} aria-labelledby={id}>
      <header className="lab-side">
        <h2 id={id} className="lab-side-title">
          <span className="legend-number">{number}</span>
          {title}
        </h2>
        {source && <Provenance source={source} />}
        {note && <div className="lab-side-note">{note}</div>}
      </header>
      <div className="lab-body">{children}</div>
    </section>
  );
}

const PROVENANCE: Record<DataSource, { label: string; text: string }> = {
  measured: { label: "Measured", text: "Recorded with real participants, or imported." },
  synthetic: { label: "Synthetic", text: "Made up. Never report it." },
};

/** Says where data comes from, with a mark that does not rely on colour: solid or hatched. */
export function Provenance({ source, compact = false }: { source: DataSource; compact?: boolean }) {
  const { label, text } = PROVENANCE[source];
  return (
    <p className="provenance-tag" data-source={source}>
      <span className="provenance-mark" aria-hidden="true" />
      <span className="tag-text">{label}</span>
      {!compact && <span className="provenance-text">{text}</span>}
    </p>
  );
}
