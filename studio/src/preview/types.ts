import type { Pattern } from "../domain/pattern";

/**
 * The preview system: one engine, several interchangeable outputs ("adapters").
 * The engine owns timing, cancellation and state. An adapter only knows how to turn a pattern
 * into calls on one browser API. A future output, such as a native Apple companion app,
 * is one more adapter. See docs/preview.md.
 */

export type OutputId = "controller" | "vibration" | "sound" | "screen";
export type OutputChoice = OutputId | "auto";

/** Outputs that move something the user can feel. Only these ask "did you feel it?". */
export const PHYSICAL_OUTPUTS: readonly OutputId[] = ["controller", "vibration"];

/**
 * What can be known about an output before playing. Kept as separate facts so that
 * "the browser has the API" is never mistaken for "a motor is connected".
 */
export interface Capability {
  readonly output: OutputId;
  /** The browser has the API this output needs. */
  readonly api: boolean;
  /**
   * What the browser reports about hardware. "unknown" when the API cannot tell, as with
   * phone vibration: a desktop browser accepts vibrate() calls with no motor to drive.
   */
  readonly hardware: "found" | "not-found" | "no-rumble" | "unknown";
  /** The device name as the browser reports it, or "". */
  readonly device: string;
  /** Play will try this output. False means it falls back to the screen. */
  readonly usable: boolean;
  /** One short sentence for the interface. */
  readonly status: string;
}

export type Capabilities = Readonly<Record<OutputId, Capability>>;

/**
 * What happened when Studio asked for playback, as reported by the browser.
 * None of these means the user felt anything: only the user can confirm that.
 */
export type Delivery =
  | "idle" // Not playing on this output yet.
  | "requested" // Studio called the API.
  | "accepted" // The browser reported success.
  | "rejected" // The browser refused or failed.
  | "lost"; // The device went away during playback.

/** The output a play request goes to, after "auto" and fallbacks are resolved. */
export interface Target {
  readonly output: OutputId;
  /** The device's reported name, used to remember whether the user felt it. */
  readonly device: string;
  /** Why this output was picked, when it is not what the user chose. Otherwise "". */
  readonly note: string;
}

/** A source of time. Injected so tests can control it. */
export interface Clock {
  now(): number;
  setTimeout(task: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
}

/** What the engine gives an adapter for one playback. */
export interface AdapterContext {
  /** Aborted when playback stops for any reason. Adapters must stop all output on abort. */
  readonly signal: AbortSignal;
  /** Milliseconds since playback started. */
  elapsedMs(): number;
  /** Runs `task` at `atMs` after the start. Never runs after the signal aborts. */
  schedule(atMs: number, task: () => void): void;
  /** Reports what the browser said. "lost" also stops this adapter. Ignored after playback ends. */
  report(delivery: Delivery, detail?: string): void;
  /** Moves the on-screen playhead. Used by the screen output. */
  showPlayhead(ms: number): void;
}

export interface PreviewAdapter {
  readonly output: OutputId;
  /** Starts output and returns at once. Must not throw; report "rejected" instead. */
  play(pattern: Pattern, context: AdapterContext): void;
}
