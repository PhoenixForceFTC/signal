import { validatePattern, type Pattern } from "./domain/pattern";

const KEY = "signal.patterns.v1";

export interface LoadedPatterns {
  readonly patterns: readonly Pattern[];
  /** Set when something could not be read. Worth showing to the user. */
  readonly problem: string | null;
}

/** Reads saved patterns. Unreadable data is copied to a backup key, never silently lost. */
export function loadPatterns(storage: () => Storage): LoadedPatterns {
  let raw: string | null;
  try {
    raw = storage().getItem(KEY);
  } catch {
    return { patterns: [], problem: "This browser is blocking local storage, so patterns cannot be saved here." };
  }
  if (raw === null) return { patterns: [], problem: null };

  let entries: unknown;
  try {
    entries = JSON.parse(raw);
  } catch {
    entries = null;
  }
  const results = Array.isArray(entries) ? entries.map(validatePattern) : [];
  const patterns = results.flatMap((result) => (result.ok ? [result.pattern] : []));
  if (Array.isArray(entries) && patterns.length === results.length) return { patterns, problem: null };

  try {
    storage().setItem(`${KEY}.backup`, raw);
  } catch {
    return { patterns, problem: "Some saved patterns could not be read, and no backup could be made." };
  }
  return { patterns, problem: `Some saved patterns could not be read. A copy is in local storage under ${KEY}.backup.` };
}

/** Returns false if the browser refused, for example because storage is full or blocked. */
export function savePatterns(storage: () => Storage, patterns: readonly Pattern[]): boolean {
  try {
    storage().setItem(KEY, JSON.stringify(patterns));
    return true;
  } catch {
    return false;
  }
}
