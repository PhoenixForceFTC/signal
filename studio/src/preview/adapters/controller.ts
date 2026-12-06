import { toSegments } from "../../domain/playback";
import { hasDualRumble } from "../capabilities";
import type { PreviewAdapter } from "../types";

/** The parts of a browser gamepad this adapter uses. Real Gamepad objects fit this shape. */
export interface RumbleGamepad {
  readonly index: number;
  readonly vibrationActuator?: {
    readonly effects?: readonly string[];
    readonly type?: string;
    playEffect(
      type: "dual-rumble",
      params: { duration: number; strongMagnitude: number; weakMagnitude: number },
    ): Promise<unknown>;
    reset(): Promise<unknown>;
  } | null;
}

export interface GamepadSource {
  /** The gamepads connected now. Called again for every effect: browsers hand out snapshots. */
  list(): readonly RumbleGamepad[];
  /** Calls `listener` with the index of each controller that disconnects. Returns an unsubscribe. */
  onDisconnect(listener: (index: number) => void): () => void;
}

/**
 * Dual-motor rumble through the Gamepad API. Motor 1 drives the strong (low-frequency) motor
 * and motor 2 the weak (high-frequency) one, as FTC's rumble1 and rumble2 do on most controllers.
 * Each step is sent as its own effect at its start time. A new effect replaces the one playing,
 * and steps longer than the browser's 5 second limit are split (see toSegments).
 */
export function createControllerAdapter(source: GamepadSource): PreviewAdapter {
  return {
    output: "controller",
    play(pattern, context) {
      const pad = source.list().find((gamepad) => hasDualRumble(gamepad.vibrationActuator));
      if (!pad) {
        context.report("rejected", "No controller with rumble is connected. Playing on screen only.");
        return;
      }
      const index = pad.index;
      const actuator = () => source.list().find((gamepad) => gamepad.index === index)?.vibrationActuator ?? null;
      const lost = () => context.report("lost", "The controller disconnected. Playing on screen only.");
      let confirmed = false;

      context.report("requested");
      for (const segment of toSegments(pattern)) {
        context.schedule(segment.startMs, () => {
          const target = actuator();
          if (!target) return lost();
          // If this task ran late, shorten the effect so the next step still starts on time.
          const late = Math.max(0, context.elapsedMs() - segment.startMs);
          target
            .playEffect("dual-rumble", {
              duration: Math.max(1, segment.durationMs - late),
              strongMagnitude: segment.motor1,
              weakMagnitude: segment.motor2,
            })
            .then(() => {
              // Resolves when the effect ends or is replaced by the next one.
              if (!confirmed) context.report("accepted");
              confirmed = true;
            })
            .catch(() => context.report("rejected", "The browser could not rumble this controller."));
        });
      }

      const unsubscribe = source.onDisconnect((gone) => gone === index && lost());
      context.signal.addEventListener(
        "abort",
        () => {
          unsubscribe();
          actuator()?.reset().catch(() => undefined); // Nothing to stop if it just left.
        },
        { once: true },
      );
    },
  };
}
