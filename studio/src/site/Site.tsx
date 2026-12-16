import { Fragment, useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { SignalGlyph } from "../components/Glyphs";
import { PatternGlyph } from "../components/PatternGlyph";
import { totalDurationMs, type Pattern } from "../domain/pattern";
import { stepIndexAt, stepStarts, tickIntervalMs } from "../domain/timeline";
import { StageCredit } from "./stage/StageView";
import { setMotion, useMotion } from "./useMotion";

/**
 * Pieces shared by the public pages (the homepage and Start). They use Studio's tokens and
 * words, so moving from a page into Studio feels like the same instrument.
 */

export const REPO = "https://github.com/PhoenixForceFTC/signal";

/** The site masthead: the glyph and name on the left, a slot on the right. */
export function SiteMasthead({ home, progress = false, children }: { home: string; progress?: boolean; children?: ReactNode }) {
  return (
    <header className="masthead site-masthead" data-progress={progress || undefined}>
      <a className="wordmark site-wordmark" href={home}>
        <SignalGlyph width={36} />
        SIGNAL <span>by 10100 Labs</span>
      </a>
      {children}
    </header>
  );
}

/** Turns the pages' motion on and off, for good: WCAG 2.2.2 and 2.3.3. Starts off when the system asks for less. */
export function MotionToggle() {
  const on = useMotion();
  return (
    <button
      type="button"
      className="motion-toggle"
      aria-pressed={on}
      onClick={() => setMotion(!on)}
    >
      <span className="motion-toggle-box" aria-hidden="true" />
      Motion{" "}
      <span className="motion-toggle-state" aria-hidden="true">
        {on ? "on" : "off"}
      </span>
    </button>
  );
}

export function SiteFooter({ studio, docs = `${REPO}/tree/main/docs` }: { studio: string; docs?: string }) {
  return (
    <footer className="site-footer">
      <div className="site-footer-who">
        <p className="legend legend-ink">LAB–001 · 10100 Labs</p>
        <p>SIGNAL is an open-source project from 10100 Labs, the engineering initiative of FTC Team 10100, Phoenix Force.</p>
        <StageCredit />
      </div>
      <nav aria-label="Footer" className="site-footer-links">
        <a href={studio}>Studio</a>
        <a href={docs}>Docs</a>
        <a href={`${REPO}/blob/main/docs/hardware.md`}>Hardware support</a>
        <a href={`${REPO}/tree/main/docs/research`}>Research notes</a>
        <a href={REPO}>GitHub</a>
        <a href={`${REPO}/blob/main/LICENSE`}>MIT licence</a>
      </nav>
    </footer>
  );
}

/**
 * A line of display type that arrives word by word. Screen readers get the sentence whole;
 * the moving words are only drawn. `--i` numbers the words for the CSS to stagger.
 */
export function Words({ text, accent }: { text: string; accent?: string }) {
  const words = text.split(" ");
  return (
    <>
      <span className="visually-hidden">{text}</span>
      <span className="words" aria-hidden="true">
        {words.map((word, index) => (
          <Fragment key={index}>
            <span className="word-mask">
              <span className="word" data-accent={word === accent || undefined} style={{ "--i": index } as CSSProperties}>
                {word}
              </span>
            </span>
            {index < words.length - 1 ? " " : null}
          </Fragment>
        ))}
      </span>
    </>
  );
}

/**
 * Leaving for another page: the paper closes over this one, names where it is going, then
 * the browser goes there. Only a plain click is held, for a moment, and only with Motion on: a
 * click with a modifier, or any other way of following the link, behaves as links do.
 */
export function useLeave(motion: boolean) {
  const [leaving, setLeaving] = useState<{ href: string; to: string } | null>(null);

  useEffect(() => {
    // Coming back with the Back button shows this page as it was left: open it again.
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) setLeaving(null);
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => window.location.assign(leaving.href), 420);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const follow = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (!motion || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setLeaving({ href: event.currentTarget.href, to });
  };

  return { leaving, follow };
}

export function LeaveCurtain({ to }: { to: string | null }) {
  return (
    <div className="curtain" data-open={to !== null || undefined} aria-hidden="true">
      <div className="curtain-mark">
        <SignalGlyph width={72} />
        <p className="legend legend-ink">{to ? `Opening ${to}` : ""}</p>
        <span className="curtain-rule" />
      </div>
    </div>
  );
}

/**
 * A pattern's glyph at its true length on a shared scale. Pointing at it runs a line across at
 * the pattern's real speed, as in Studio's library; while the pattern really plays, its orange
 * playhead shows here too.
 */
export function GlyphPlayer({
  pattern,
  scaleMs,
  widthPx,
  elapsedMs = null,
}: {
  pattern: Pattern;
  scaleMs: number;
  widthPx: number;
  elapsedMs?: number | null;
}) {
  const total = totalDurationMs(pattern);
  // In percent of the drawn width, so the line and playhead fit however wide the glyph is shown.
  const span = (total / scaleMs) * 100;
  return (
    <span className="glyph-player" style={{ width: `${widthPx}px`, "--sweep-ms": `${total}ms`, "--sweep-to": `${span}%` } as CSSProperties}>
      <PatternGlyph pattern={pattern} scaleMs={scaleMs} widthPx={widthPx} />
      <span className="glyph-sweep" />
      {elapsedMs !== null && elapsedMs < total && <span className="glyph-playhead" style={{ left: `${(elapsedMs / scaleMs) * 100}%` }} />}
    </span>
  );
}

/**
 * A pattern drawn like Studio's scope: height is strength, width is time, on a graticule, with
 * an axis in milliseconds. While `elapsedMs` is set, the step playing and the playhead are the
 * only orange on the page, and steps already played keep a fading trail. Pauses are hatched.
 */
export function PatternScope({ pattern, elapsedMs, label }: { pattern: Pattern; elapsedMs: number | null; label: string }) {
  const total = totalDurationMs(pattern);
  const starts = stepStarts(pattern);
  const playing = elapsedMs !== null && elapsedMs < total;
  const active = playing ? stepIndexAt(pattern, elapsedMs) : -1;
  const tick = tickIntervalMs(total);
  const ticks: number[] = [];
  for (let ms = 0; ms < total - tick / 3; ms += tick) ticks.push(ms);

  return (
    <figure className="scope" data-playing={playing || undefined}>
      <div className="scope-plot" role="img" aria-label={label}>
        <div className="scope-grid" aria-hidden="true">
          {ticks.map((ms) => (
            <span key={ms} style={{ left: `${(ms / total) * 100}%` }} />
          ))}
        </div>
        {pattern.steps.map((step, index) => {
          const power = Math.max(step.motor1, step.motor2);
          const left = ((starts[index] ?? 0) / total) * 100;
          const width = (step.durationMs / total) * 100;
          return (
            <span
              key={index}
              className="scope-step"
              data-kind={power === 0 ? "pause" : "pulse"}
              data-active={index === active || undefined}
              style={
                {
                  left: `${left}%`,
                  width: `${width}%`,
                  height: power === 0 ? "100%" : `${Math.max(power, 0.04) * 100}%`,
                  "--i": index,
                } as CSSProperties
              }
            />
          );
        })}
        {playing && <span className="scope-playhead" aria-hidden="true" style={{ left: `${(elapsedMs / total) * 100}%` }} />}
      </div>
      <div className="scope-axis legend" aria-hidden="true">
        {ticks
          // A tick label too close to the end would collide with the length.
          .filter((ms) => total - ms >= tick * 0.75)
          .map((ms) => (
            <span key={ms} style={{ left: `${(ms / total) * 100}%` }}>
              {ms}
            </span>
          ))}
        <span className="scope-axis-end">{total} ms</span>
      </div>
    </figure>
  );
}
