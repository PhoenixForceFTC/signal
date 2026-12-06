import { toVibrationPattern } from "../../domain/playback";
import type { PreviewAdapter } from "../types";

/** navigator.vibrate, or a fake in tests. */
export type Vibrate = (pattern: number | number[]) => boolean;

/**
 * Phone vibration through the Vibration API. The whole pattern goes to the browser in one call,
 * so the device keeps the timing, not this page. The API has no strength and one motor, so
 * strength and the two motors are lost (see toVibrationPattern).
 *
 * `true` from vibrate() means the browser accepted the pattern. It does not mean a motor moved:
 * desktop browsers accept it with no motor at all.
 */
export function createVibrationAdapter(vibrate: Vibrate): PreviewAdapter {
  return {
    output: "vibration",
    play(pattern, context) {
      const plan = toVibrationPattern(pattern);
      if (plan.pattern.length === 0) {
        context.report("accepted", "Every step is a pause, so there is nothing to vibrate.");
        return;
      }
      context.report("requested");
      let accepted: boolean;
      try {
        accepted = vibrate(plan.pattern);
      } catch {
        accepted = false;
      }
      if (!accepted) {
        context.report("rejected", "The browser refused to vibrate. Some browsers block it until you tap the page.");
        return;
      }
      context.report("accepted", plan.truncated ? "Too long for phone vibration: the end is cut off." : "");
      context.signal.addEventListener("abort", () => vibrate(0), { once: true });
    },
  };
}
