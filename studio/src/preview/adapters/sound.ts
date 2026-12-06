import { totalDurationMs } from "../../domain/pattern";
import { toToneChanges } from "../../domain/playback";
import type { PreviewAdapter } from "../types";

/** The parts of an AudioContext this adapter uses, so tests can pass a fake. */
export type AudioOut = Pick<
  AudioContext,
  "currentTime" | "state" | "resume" | "createOscillator" | "createGain" | "destination"
>;

/** Motor 1 is the strong, low motor; motor 2 the weak, high one. A fifth apart, so both can be heard. */
export const TONE_HZ = { motor1: 196, motor2: 294 } as const;
/** Loudness at full strength, per tone. Both at once stay well below clipping. */
export const FULL_GAIN = 0.2;
/** How fast loudness follows a change, in seconds. Short enough to keep rhythm, long enough not to click. */
const SMOOTHING_S = 0.004;

/**
 * An audible stand-in for rumble through Web Audio: one tone per motor, loudness following
 * strength. Changes are scheduled on the audio clock up front, so timing does not depend on
 * this page's timers.
 *
 * @param getAudio returns the shared AudioContext, created on first use. Browsers only allow
 *   sound to start after a click or key press, which is when Play calls this.
 */
export function createSoundAdapter(getAudio: () => AudioOut): PreviewAdapter {
  return {
    output: "sound",
    play(pattern, context) {
      let audio: AudioOut;
      try {
        audio = getAudio();
      } catch {
        context.report("rejected", "The browser could not start sound.");
        return;
      }
      context.report("requested");
      audio
        .resume()
        .then(() =>
          audio.state === "running"
            ? context.report("accepted")
            : context.report("rejected", "The browser kept sound paused."),
        )
        .catch(() => context.report("rejected", "The browser could not start sound."));

      const start = audio.currentTime;
      const end = start + totalDurationMs(pattern) / 1000;
      const changes = toToneChanges(pattern);
      const voices = (["motor1", "motor2"] as const).map((motor) => {
        const oscillator = audio.createOscillator();
        oscillator.type = "triangle";
        oscillator.frequency.value = TONE_HZ[motor];
        const gain = audio.createGain();
        gain.gain.value = 0;
        oscillator.connect(gain).connect(audio.destination);
        for (const { atMs, level } of changes[motor]) {
          gain.gain.setTargetAtTime(level * FULL_GAIN, start + atMs / 1000, SMOOTHING_S);
        }
        oscillator.onended = () => {
          oscillator.disconnect();
          gain.disconnect();
        };
        oscillator.start(start);
        oscillator.stop(end + 0.1);
        return { oscillator, gain };
      });

      context.signal.addEventListener(
        "abort",
        () => {
          const now = audio.currentTime;
          for (const { oscillator, gain } of voices) {
            gain.gain.cancelScheduledValues(now);
            gain.gain.setTargetAtTime(0, now, SMOOTHING_S);
            oscillator.stop(now + 0.05); // A later stop() replaces the earlier one.
          }
        },
        { once: true },
      );
    },
  };
}
