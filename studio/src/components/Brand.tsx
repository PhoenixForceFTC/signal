import type { ReactNode } from "react";
import { SignalGlyph } from "./Glyphs";

/**
 * Shared SIGNAL brand pieces, used by Studio and Lab and meant for the public site (Phase 006),
 * so every surface names and marks the product the same way.
 */

/** "▮▮▮ SIGNAL Studio": the glyph, the name, and which part of SIGNAL this is. */
export function Wordmark({ product, level = null }: { product: string; level?: number | null }) {
  return (
    <p className="wordmark">
      <SignalGlyph width={36} level={level} />
      SIGNAL <span>{product}</span>
    </p>
  );
}

/** A boxed label for something set apart: Experimental, Beta. Text, never colour alone. */
export function Tag({ children }: { children: ReactNode }) {
  return <span className="tag">{children}</span>;
}

/**
 * How far a claim has been checked, as AGENTS.md asks every surface to say. The mark is a
 * square, as in Lab: empty (not tested), hatched (checked in software or simulation),
 * solid (checked on real hardware). Never colour alone, so it survives print and greyscale.
 */
export type Evidence = "not-tested" | "simulated" | "software" | "physical";

export const EVIDENCE_LABEL: Record<Evidence, string> = {
  "not-tested": "Not tested",
  simulated: "Simulated",
  software: "Software-tested",
  physical: "Physically verified",
};

export function EvidenceTag({ evidence, children }: { evidence: Evidence; children?: ReactNode }) {
  return (
    <span className="evidence-tag" data-evidence={evidence}>
      <span className="evidence-mark" aria-hidden="true" />
      {children ?? EVIDENCE_LABEL[evidence]}
    </span>
  );
}
