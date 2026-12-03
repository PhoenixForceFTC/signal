import { useCallback, useEffect, useRef, useState } from "react";
import { findRumble } from "./controller";
import { totalDurationMs, type Pattern } from "./domain/pattern";
import { toSegments } from "./domain/playback";

/** Moves the playhead in real time and, if a controller can rumble, rumbles it in step. */
export function usePlayback(onRumbleError: () => void) {
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const frame = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (frame.current === null) return;
    cancelAnimationFrame(frame.current);
    frame.current = null;
    setElapsedMs(null);
    findRumble()?.reset().catch(() => undefined); // Nothing to stop if the controller just left.
  }, []);

  useEffect(() => stop, [stop]);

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
    frame.current = requestAnimationFrame(tick);
  }

  return { elapsedMs, play, stop };
}
