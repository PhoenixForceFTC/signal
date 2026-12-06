import { totalDurationMs, type Pattern } from "../domain/pattern";
import {
  PHYSICAL_OUTPUTS,
  type AdapterContext,
  type Clock,
  type Delivery,
  type OutputId,
  type PreviewAdapter,
  type Target,
} from "./types";

export interface PreviewState {
  readonly playing: boolean;
  /** Playhead position in the played pattern, or null when stopped. */
  readonly elapsedMs: number | null;
  /** The output of the current or last playback. */
  readonly target: Target | null;
  /** What the browser reported for that output. */
  readonly delivery: Delivery;
  /** A short sentence about fallbacks and failures, or "". */
  readonly note: string;
  /**
   * What the user said they felt, by output and device name. Studio cannot sense vibration,
   * so this is the only "physically verified" evidence there is.
   */
  readonly felt: Readonly<Record<string, boolean>>;
}

const IDLE: PreviewState = { playing: false, elapsedMs: null, target: null, delivery: "idle", note: "", felt: {} };

/** The key under which a confirmation is remembered. */
export function feltKey(target: Pick<Target, "output" | "device">): string {
  return `${target.output}|${target.device}`;
}

/**
 * Plays one pattern at a time on the screen plus at most one other output.
 *
 * - A new play stops the previous one first, so sessions never overlap.
 * - Stop aborts one signal per session. Every scheduled task and every adapter listens to it.
 * - Physical and audible outputs only start when the call comes from a user action.
 */
export class PreviewEngine {
  private state: PreviewState = IDLE;
  private session: AbortController | null = null;
  private readonly listeners = new Set<() => void>();
  private readonly screen: PreviewAdapter;
  private readonly adapters: ReadonlyMap<OutputId, PreviewAdapter>;
  private readonly clock: Clock;

  constructor(adapters: readonly PreviewAdapter[], clock: Clock) {
    this.adapters = new Map(adapters.map((adapter) => [adapter.output, adapter]));
    const screen = this.adapters.get("screen");
    if (!screen) throw new Error("The preview engine needs a screen adapter.");
    this.screen = screen;
    this.clock = clock;
  }

  getState = (): PreviewState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /**
   * @param userActivated true only when called from a click or key press. Otherwise only the
   *   screen plays, so nothing ever buzzes or sounds by itself.
   */
  play = (pattern: Pattern, requested: Target, userActivated: boolean): void => {
    this.stop();
    const target: Target =
      requested.output !== "screen" && !userActivated
        ? { output: "screen", device: "", note: "Press Play to preview on a device." }
        : requested;

    const session = new AbortController();
    this.session = session;
    const startedAt = this.clock.now();
    const totalMs = totalDurationMs(pattern);

    this.update({ playing: true, elapsedMs: 0, target, delivery: "idle", note: target.note });

    const schedule = (signal: AbortSignal, atMs: number, task: () => void) => {
      if (signal.aborted) return;
      // Each task is timed from the start, not from the task before it, so delays never add up.
      const delay = startedAt + atMs - this.clock.now();
      // A task that is already due runs now. For the first step that means inside the click or
      // key press, which some browsers require before they vibrate or make sound.
      if (delay <= 0) {
        task();
        return;
      }
      const id = this.clock.setTimeout(() => signal.aborted || task(), delay);
      signal.addEventListener("abort", () => this.clock.clearTimeout(id), { once: true });
    };

    const run = (adapter: PreviewAdapter, primary: boolean) => {
      // Each adapter gets its own signal, so a lost controller stops only the controller.
      const own = new AbortController();
      session.signal.addEventListener("abort", () => own.abort(), { once: true });
      const context: AdapterContext = {
        signal: own.signal,
        elapsedMs: () => Math.min(totalMs, this.clock.now() - startedAt),
        schedule: (atMs, task) => schedule(own.signal, atMs, task),
        report: (delivery, detail = "") => {
          if (own.signal.aborted || !primary) return;
          if (delivery === "lost") own.abort();
          this.update({ delivery, note: detail || this.state.note });
        },
        showPlayhead: (ms) => {
          if (!session.signal.aborted) this.update({ elapsedMs: Math.min(totalMs, Math.max(0, ms)) });
        },
      };
      try {
        adapter.play(pattern, context);
      } catch {
        context.report("rejected", "This output failed to start.");
      }
    };

    run(this.screen, target.output === "screen");
    const extra = target.output === "screen" ? undefined : this.adapters.get(target.output);
    if (extra) run(extra, true);
    else if (target.output !== "screen") this.update({ delivery: "rejected", note: "This output is not available." });

    schedule(session.signal, totalMs, () => this.stop());
  };

  /** Stops everything at once. Safe to call at any time, any number of times. */
  stop = (): void => {
    const session = this.session;
    if (!session) return;
    this.session = null;
    session.abort(); // Clears every scheduled task and tells every adapter to stop.
    this.update({ playing: false, elapsedMs: null });
  };

  /** Stops, and clears what is known about the last playback. Answers about feel are kept. */
  reset = (): void => {
    this.stop();
    this.update({ target: null, delivery: "idle", note: "" });
  };

  /** Records the user's answer to "did you feel it?" for the last physical playback. */
  confirmFelt = (felt: boolean): void => {
    const target = this.state.target;
    if (!target || !PHYSICAL_OUTPUTS.includes(target.output)) return;
    this.update({ felt: { ...this.state.felt, [feltKey(target)]: felt } });
  };

  private update(change: Partial<PreviewState>) {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }
}

/** Minimal shape of `document` and `window` for stopWhenPageInactive, so tests can fake them. */
interface PageEvents {
  readonly hidden: boolean;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

/** Stops playback when the tab is hidden or the page is left. Returns a function that undoes this. */
export function stopWhenPageInactive(stop: () => void, page: PageEvents, win: Omit<PageEvents, "hidden">): () => void {
  const onVisibility = () => page.hidden && stop();
  page.addEventListener("visibilitychange", onVisibility);
  win.addEventListener("pagehide", stop);
  return () => {
    page.removeEventListener("visibilitychange", onVisibility);
    win.removeEventListener("pagehide", stop);
  };
}
