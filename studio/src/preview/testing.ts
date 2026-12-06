import type { Clock } from "./types";

/** A clock for tests: time moves only when `advance` is called, and timers fire in order. */
export function fakeClock(startMs = 0) {
  let now = startMs;
  let nextId = 1;
  const timers = new Map<number, { at: number; task: () => void }>();
  const clock: Clock = {
    now: () => now,
    setTimeout(task, ms) {
      const id = nextId++;
      timers.set(id, { at: now + ms, task });
      return id;
    },
    clearTimeout: (id) => void timers.delete(id as number),
  };
  return {
    clock,
    /** Moves time forward, running each timer at its own time. */
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!due) break;
        timers.delete(due[0]);
        now = Math.max(now, due[1].at); // A stalled clock never goes back.
        due[1].task();
      }
      now = end;
    },
    /** Moves time without running timers, as when the browser is busy. */
    stall(ms: number) {
      now += ms;
    },
    pending: () => timers.size,
  };
}
