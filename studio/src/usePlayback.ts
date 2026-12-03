import { useCallback, useEffect, useRef, useState } from "react";
import { findRumble } from "./controller";
import { totalDurationMs, type Pattern } from "./domain/pattern";
import { toSegments } from "./domain/playback";

/**
 * Moves the playhead in real time and, if a controller can rumble, rumbles it in step.
 * Stopping cancels the next frame and tells the controller to stop at once,
 * and playback also stops when the page is hidden or the component goes away.
 */
export function usePlayback(onRumbleError: () => void) {
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [onController, setOnController] = useState(false);
  const frame = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (frame.current === null) return;
    cancelAnimationFrame(frame.current);
    frame.current = null;
    setElapsedMs(null);
    setOnController(false);
    findRumble()?.reset().catch(() => undefined); // Nothing to stop if the controller just left.
  }, []);

  useEffect(() => {
    const stopWhenHidden = () => document.hidden && stop();
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () => {
      document.removeEventListener("visibilitychange", stopWhenHidden);
      stop();
    };
  }, [stop]);

  function play(pattern: Pattern) {
    stop();
    const rumble = findRumble();
    const segments = toSegments(pattern);
    const totalMs = totalDurationMs(pattern);
    const startedAt = performance.now();
    let next = 0;

    const tick = () => {
      const elapsed = performance.now() - startedAt;
      if (elapsed >= totalMs) {
        stop();
        return;
      }

      // Start the segment we are in now. After a slow frame, skip any that are already over.
      let current = null;
      for (let segment = segments[next]; segment && segment.startMs <= elapsed; segment = segments[next]) {
        current = segment;
        next += 1;
      }
      if (current && rumble) {
        rumble
          .playEffect("dual-rumble", {
            duration: current.startMs + current.durationMs - elapsed,
            strongMagnitude: current.motor1,
            weakMagnitude: current.motor2,
          })
          .catch(onRumbleError);
      }

      setElapsedMs(elapsed);
      frame.current = requestAnimationFrame(tick);
    };
    setElapsedMs(0); // Shows Stop at once, without waiting for the first frame.
    setOnController(rumble !== null);
    frame.current = requestAnimationFrame(tick);
  }

  return { elapsedMs, onController, play, stop };
}
