import type { Pattern } from "./pattern";
import { PRESETS } from "./presets";

/**
 * How the public pages (the homepage and Start) hand a choice over to Studio: a preset and an
 * export target in Studio's address, such as `studio/?pattern=object-acquired&export=core`.
 * Plain strings in and out, so it can be tested without a browser. Anything unknown is ignored,
 * and Studio opens as it always does.
 */

export type HandoffTarget = "sdk" | "core";

export interface Handoff {
  /** The preset to open, or null for Studio's usual first pattern. */
  readonly pattern: Pattern | null;
  /** The export target to select, or null to keep the default (FTC SDK). */
  readonly target: HandoffTarget | null;
}

/** A preset's name as it appears in an address: "Object acquired" becomes "object-acquired". */
export function patternSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The preset with this slug, or null. Only presets: an address cannot carry a whole pattern. */
export function presetBySlug(slug: string): Pattern | null {
  return PRESETS.find((pattern) => patternSlug(pattern.name) === slug) ?? null;
}

/** Reads a handoff from the query part of Studio's address (`location.search`). */
export function readHandoff(search: string): Handoff {
  const params = new URLSearchParams(search);
  const slug = params.get("pattern");
  const target = params.get("export");
  return {
    pattern: slug ? presetBySlug(slug) : null,
    target: target === "sdk" || target === "core" ? target : null,
  };
}

/**
 * Studio's address with a handoff. `studio` is the path to Studio from the page linking to it,
 * such as "./studio/" from the homepage. `learn` opens SIGNAL Learn, which builds its own pattern.
 */
export function studioHref(
  studio: string,
  options: { readonly pattern?: Pattern | null; readonly target?: HandoffTarget | null; readonly learn?: boolean } = {},
): string {
  const params = new URLSearchParams();
  if (options.pattern && presetBySlug(patternSlug(options.pattern.name))) params.set("pattern", patternSlug(options.pattern.name));
  // FTC SDK is Studio's default, so it is left out of the address.
  if (options.target === "core") params.set("export", "core");
  const query = params.toString();
  return `${studio}${query ? `?${query}` : ""}${options.learn ? "#learn" : ""}`;
}
