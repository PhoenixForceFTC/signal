import { parseSession, type Session } from "./session";

/** SIGNAL Lab keeps sessions in this browser only. Nothing is sent anywhere. */
const KEY = "signal.lab.sessions.v1";

export interface LoadedSessions {
  readonly sessions: readonly Session[];
  readonly problem: string | null;
}

/** Reads saved sessions. Unreadable data is copied to a backup key, never silently lost. */
export function loadSessions(storage: () => Storage): LoadedSessions {
  let raw: string | null;
  try {
    raw = storage().getItem(KEY);
  } catch {
    return { sessions: [], problem: "This browser is blocking local storage: export sessions before closing the page." };
  }
  if (raw === null) return { sessions: [], problem: null };
  let entries: unknown;
  try {
    entries = JSON.parse(raw);
  } catch {
    entries = null;
  }
  const results = Array.isArray(entries) ? entries.map(parseSession) : [];
  const sessions = results.flatMap((result) => (result.ok ? [result.session] : []));
  if (Array.isArray(entries) && sessions.length === results.length) return { sessions, problem: null };
  try {
    storage().setItem(`${KEY}.backup`, raw);
  } catch {
    return { sessions, problem: "Some saved sessions could not be read, and no backup could be made." };
  }
  return { sessions, problem: `Some saved sessions could not be read. A copy is in local storage under ${KEY}.backup.` };
}

/** Returns false if the browser refused. */
export function saveSessions(storage: () => Storage, sessions: readonly Session[]): boolean {
  try {
    storage().setItem(KEY, JSON.stringify(sessions));
    return true;
  } catch {
    return false;
  }
}
