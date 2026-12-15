/**
 * Undo and redo for any value. Plain data and functions, so it is easy to test.
 *
 * Changes that share a merge key and arrive one after another become one undo step.
 * A drag sends many changes but should be undone in one go, so each drag uses its own key.
 */
export interface History<T> {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
  /** Key of the last recorded change, or null after an undo or redo. */
  readonly mergeKey: string | null;
}

/** Enough for a long editing session without keeping every keystroke forever. */
export const HISTORY_LIMIT = 100;

export function createHistory<T>(present: T): History<T> {
  return { past: [], present, future: [], mergeKey: null };
}

export function record<T>(history: History<T>, next: T, mergeKey: string | null = null): History<T> {
  if (Object.is(next, history.present)) return history;
  if (mergeKey !== null && mergeKey === history.mergeKey) {
    return { ...history, present: next, future: [] };
  }
  return {
    past: [...history.past, history.present].slice(-HISTORY_LIMIT),
    present: next,
    future: [],
    mergeKey,
  };
}

export function undo<T>(history: History<T>): History<T> {
  const previous = history.past.at(-1);
  if (history.past.length === 0) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous as T,
    future: [history.present, ...history.future],
    mergeKey: null,
  };
}

export function redo<T>(history: History<T>): History<T> {
  const [next, ...rest] = history.future;
  if (history.future.length === 0) return history;
  return {
    past: [...history.past, history.present],
    present: next as T,
    future: rest,
    mergeKey: null,
  };
}

/**
 * Takes back the change still being merged under `mergeKey`, as if it never happened.
 * Used when a drag is cancelled with Escape, so it leaves no empty step in the history.
 * Does nothing if a different change came last. Redo history cleared by the drag stays cleared.
 */
export function discardMerge<T>(history: History<T>, mergeKey: string): History<T> {
  const previous = history.past.at(-1);
  if (history.mergeKey !== mergeKey || history.past.length === 0) return history;
  return { past: history.past.slice(0, -1), present: previous as T, future: [], mergeKey: null };
}
