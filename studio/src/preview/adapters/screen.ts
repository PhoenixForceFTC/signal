import type { PreviewAdapter } from "../types";

/** requestAnimationFrame and cancelAnimationFrame, or fakes in tests. */
export interface FrameSource {
  request(callback: () => void): number;
  cancel(id: number): void;
}

/**
 * The visual preview: moves the playhead once per screen frame. The timeline highlights the
 * playing step from the playhead position. It always runs, beside any other output, and it is
 * the fallback when nothing else can play.
 */
export function createScreenAdapter(frames: FrameSource): PreviewAdapter {
  return {
    output: "screen",
    play(_pattern, context) {
      let frame = 0;
      const tick = () => {
        context.showPlayhead(context.elapsedMs());
        frame = frames.request(tick);
      };
      context.showPlayhead(0);
      context.report("accepted");
      frame = frames.request(tick);
      context.signal.addEventListener("abort", () => frames.cancel(frame), { once: true });
    },
  };
}
