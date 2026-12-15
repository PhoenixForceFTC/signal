import { useEffect, useState } from "react";
import { totalDurationMs, type Pattern } from "../domain/pattern";

/**
 * For showing the spatial view outside Studio, such as on a landing page, where there is no
 * preview engine: a playhead that loops the pattern with a pause between plays. Returns null
 * with reduced motion, so the view shows the pattern's first step and stays still.
 *
 *   const elapsedMs = useLoopingPlayback(pattern);
 *   <SpatialView played={pattern} elapsedMs={elapsedMs} selected={0} />
 */
export function useLoopingPlayback(pattern: Pattern, gapMs = 700): number | null {
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const cycle = totalDurationMs(pattern) + gapMs;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const position = (now - start) % cycle;
      setElapsedMs(position < totalDurationMs(pattern) ? position : null);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [pattern, gapMs]);

  return elapsedMs;
}
