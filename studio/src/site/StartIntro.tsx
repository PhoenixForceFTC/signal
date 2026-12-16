import { useEffect, useRef, useState, type CSSProperties } from "react";

/**
 * Start's opening, about two seconds, once per browser session and only with Motion on.
 * The SIGNAL glyph's modules rise, a playhead plays them like a pattern (each one swells and
 * turns orange as it is played, then fades back to ink), and the paper lifts while the glyph flies
 * into the masthead. Any key, click, touch or scroll skips straight to the page.
 *
 * Only drawn: the page underneath is complete and readable by screen readers the whole time.
 */

const SEEN_KEY = "signal.start.intro";
const HEIGHTS = [40, 80, 120, 80, 40];

/** Phases, in ms from the start. `lift` is when the page underneath should begin to arrive. */
const LIFT_MS = 1350;
const DONE_MS = 2150;

export function introWanted(motion: boolean): boolean {
  if (!motion) return false;
  try {
    return window.sessionStorage.getItem(SEEN_KEY) === null;
  } catch {
    return true;
  }
}

type Phase = "rise" | "lift" | "skip";

export function StartIntro({ onLift, onDone }: { onLift: () => void; onDone: () => void }) {
  const [phase, setPhase] = useState<Phase>("rise");
  const [flight, setFlight] = useState<string | null>(null);
  const glyph = useRef<HTMLDivElement>(null);
  const calls = useRef({ onLift, onDone });

  useEffect(() => {
    calls.current = { onLift, onDone };
  });

  useEffect(() => {
    try {
      window.sessionStorage.setItem(SEEN_KEY, "seen");
    } catch {
      // Without storage the opening plays on every visit; still skippable.
    }
    let lifted = false;
    const timers: number[] = [];
    const lift = (skipped: boolean) => {
      if (lifted) return;
      lifted = true;
      timers.forEach((timer) => window.clearTimeout(timer));
      // Fly the big glyph to where the masthead's glyph sits.
      const from = glyph.current?.getBoundingClientRect();
      const to = document.querySelector(".site-wordmark .glyph")?.getBoundingClientRect();
      if (from && to && !skipped && from.width > 0) {
        const scale = to.width / from.width;
        const dx = to.left + to.width / 2 - (from.left + from.width / 2);
        const dy = to.top + to.height / 2 - (from.top + from.height / 2);
        setFlight(`translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${scale.toFixed(4)})`);
      }
      setPhase(skipped ? "skip" : "lift");
      calls.current.onLift();
      timers.push(window.setTimeout(() => calls.current.onDone(), skipped ? 320 : DONE_MS - LIFT_MS));
    };
    timers.push(window.setTimeout(() => lift(false), LIFT_MS));
    const skip = () => lift(true);
    const events = ["keydown", "pointerdown", "wheel", "touchstart"] as const;
    events.forEach((name) => window.addEventListener(name, skip, { passive: true }));
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      events.forEach((name) => window.removeEventListener(name, skip));
    };
  }, []);

  return (
    <div className="intro" data-phase={phase} aria-hidden="true">
      <div className="intro-stage">
        <p className="legend legend-ink intro-legend">LAB–001 · SIGNAL</p>
        <div className="intro-glyph" ref={glyph} style={flight ? { transform: flight } : undefined}>
          {HEIGHTS.map((height, index) => (
            <span key={index} className="intro-module" style={{ "--h": height / 120, "--i": index } as CSSProperties} />
          ))}
          <span className="intro-playhead" />
        </div>
        <span className="intro-rule" />
        <p className="intro-line">Three questions, then Studio opens with your pattern.</p>
      </div>
      <p className="legend intro-skip">
        <span className="intro-skip-key">Press any key to skip</span>
        <span className="intro-skip-tap">Tap to skip</span>
      </p>
    </div>
  );
}
