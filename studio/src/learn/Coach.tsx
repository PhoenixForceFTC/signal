import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { totalDurationMs } from "../domain/pattern";
import { channelState } from "../spatial/channels";
import { Controller2D } from "../spatial/Controller2D";
import { useLoopingPlayback } from "../spatial/useLoopingPlayback";
import { LEARN_PATTERN, lessonNumber, LESSONS, type LessonId } from "./lessons";

/**
 * The SIGNAL Learn coach: a small card beside the real control each lesson is about, a
 * spotlight on that control and, where there is a gesture to learn, a looping demonstration
 * of it. It never blocks the editor: everything stays clickable, and a lesson ends when the
 * learner actually does the thing. Loaded only when Learn is started.
 */

interface Props {
  lesson: LessonId;
  completed: readonly LessonId[];
  playing: boolean;
  spatialOpen: boolean;
  exportTarget: "sdk" | "core";
  /** True when leaving could put back work the learner had before Learn started. */
  canRestore: boolean;
  onNext: () => void;
  onBack: () => void;
  onExit: (restore: boolean) => void;
  onFinish: () => void;
  onRestart: () => void;
}

const SELECTED_STEP = '.step[aria-selected="true"]';
const LEARN_BUTTON = `.pattern-button[data-pattern="${LEARN_PATTERN.name}"]`;

type Demo = "down" | "right" | "press";

/**
 * What to point at: the first visible match of `spot`, a gesture to show on `demo`, and,
 * where the card must not cover something the lesson needs (the export steps, the grips
 * while playing), an element to set the card beside.
 */
interface Targets {
  readonly spot: readonly string[];
  readonly demo?: { readonly selector: string; readonly kind: Demo };
  readonly beside?: readonly string[];
}

function targetsFor(lesson: LessonId, spatialOpen: boolean): Targets | null {
  switch (lesson) {
    case "choose":
      return { spot: [LEARN_BUTTON, ".library-toggle"], demo: { selector: `${LEARN_BUTTON}, .library-toggle`, kind: "press" } };
    case "strength":
      return { spot: [SELECTED_STEP], demo: { selector: `${SELECTED_STEP} .power-handle`, kind: "down" } };
    case "duration":
      return { spot: [SELECTED_STEP], demo: { selector: `${SELECTED_STEP} .duration-handle`, kind: "right" } };
    case "channels":
      return spatialOpen ? { spot: ["#spatial-view"] } : { spot: [".spatial-toggle"], demo: { selector: ".spatial-toggle", kind: "press" } };
    case "preview":
      return {
        spot: [".experience .play", ".dock .play"],
        demo: { selector: ".experience .play", kind: "press" },
        beside: spatialOpen ? ["#spatial-view"] : undefined,
      };
    case "export":
      return { spot: [".export .copy-java", ".dock .copy-java"], beside: [".export .copy-java"] };
    default:
      return null;
  }
}

// keyHints: only with a fine pointer (mouse or trackpad). Phones and tablets get no keyboard words.
function copyFor(lesson: LessonId, props: Props, libraryHidden: boolean, keyHints: boolean): { title: string; text: string } {
  switch (lesson) {
    case "intro":
      return {
        title: "Feel what your robot knows.",
        text: "Drivers watch the field, not a screen. When the intake grabs a game piece, the controller can say so. Let's build that signal.",
      };
    case "choose":
      return {
        title: "Start from a preset",
        text: libraryHidden ? `Open the patterns and pick ${LEARN_PATTERN.name}.` : `Pick ${LEARN_PATTERN.name}. It swells and ends firm, like a grip closing.`,
      };
    case "strength":
      return { title: "Height is strength", text: `Drag the top of the bar up or down.${keyHints ? " Keys: ↑ ↓." : ""}` };
    case "duration":
      return { title: "Width is time", text: `Drag the bar's right edge.${keyHints ? " Keys: [ ]." : ""}` };
    case "channels":
      return props.spatialOpen
        ? { title: "One motor in each grip", text: "Motor 1 is on the left, motor 2 on the right. This pattern drives both." }
        : { title: "One motor in each grip", text: "Open Spatial view to see where they are." };
    case "preview":
      return props.playing
        ? { title: "Playing", text: props.spatialOpen ? "Both grips follow the playhead." : "The playhead crosses each step." }
        : { title: "Try it", text: "Press Play. No controller needed: the screen plays it too." };
    case "export":
      return {
        title: "Put it on the robot",
        text: props.exportTarget === "core" ? "Choose FTC SDK, then Copy Java." : "Copy Java. It needs nothing but the FTC SDK.",
      };
    case "done":
      return {
        title: "Your pattern",
        text: "It's in the editor, still yours to change. Paste the Java into TeamCode and call it when the intake closes.",
      };
  }
}

const SUMMARY: Partial<Record<LessonId, string>> = {
  choose: "Started from a preset",
  strength: "Changed a strength",
  duration: "Changed a length",
  channels: "Saw where the motors are",
  preview: "Played it",
  export: "Copied FTC Java",
};

// A media query as a store for useSyncExternalStore: read now, and re-render when it changes.
function mediaQuery(query: string) {
  return {
    subscribe: (callback: () => void) => {
      const list = window.matchMedia?.(query);
      list?.addEventListener("change", callback);
      return () => list?.removeEventListener("change", callback);
    },
    read: () => window.matchMedia?.(query).matches ?? false,
  };
}
const reduced = mediaQuery("(prefers-reduced-motion: reduce)");
const finePointer = mediaQuery("(pointer: fine)");

interface Box {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
}

type Placement = "below" | "above" | "beside" | "corner" | "center";

interface Geometry {
  readonly spot: Box | null;
  readonly demo: Box | null;
  readonly card: { readonly top: number; readonly left: number; readonly width: number; readonly placement: Placement };
  /** The library is folded away (narrow screens), so the lesson asks to open it first. */
  readonly libraryHidden: boolean;
  /** Just after a lesson change: the spotlight and card glide to the new place. */
  readonly glide: boolean;
}

const CARD_WIDTH = 328;
const GLIDE_MS = 320;
const GAP = 12;
const EDGE = 12;

function firstVisible(selectors: readonly string[]): Element | null {
  for (const selector of selectors) {
    for (const element of document.querySelectorAll(selector)) {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return element;
    }
  }
  return null;
}

function boxOf(element: Element | null, pad = 0): Box | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return { top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 };
}

const close = (a: number, b: number) => Math.abs(a - b) < 0.5;
const sameBox = (a: Box | null, b: Box | null) =>
  a === b || (a !== null && b !== null && close(a.top, b.top) && close(a.left, b.left) && close(a.width, b.width) && close(a.height, b.height));

/** Where the card goes: below the target, else above, else beside it, else a corner. */
function placeCard(spot: Box | null, height: number, beside: Box | null): Geometry["card"] {
  const viewW = window.innerWidth;
  const viewH = window.innerHeight;
  const width = Math.min(CARD_WIDTH, viewW - EDGE * 2);
  if (!spot) return { top: Math.max(EDGE, (viewH - height) / 2), left: (viewW - width) / 2, width, placement: "center" };
  if (beside) {
    const top = Math.min(Math.max(EDGE, beside.top), viewH - height - EDGE);
    if (beside.left + beside.width + GAP + width <= viewW - EDGE) return { top, left: beside.left + beside.width + GAP, width, placement: "beside" };
    if (beside.left - GAP - width >= EDGE) return { top, left: beside.left - GAP - width, width, placement: "beside" };
  }
  const left = Math.min(Math.max(EDGE, spot.left), viewW - width - EDGE);
  if (spot.top + spot.height + GAP + height <= viewH - EDGE) return { top: spot.top + spot.height + GAP, left, width, placement: "below" };
  if (spot.top - GAP - height >= EDGE) return { top: spot.top - GAP - height, left, width, placement: "above" };
  const top = Math.min(Math.max(EDGE, spot.top), viewH - height - EDGE);
  if (spot.left + spot.width + GAP + width <= viewW - EDGE) return { top, left: spot.left + spot.width + GAP, width, placement: "beside" };
  if (spot.left - GAP - width >= EDGE) return { top, left: spot.left - GAP - width, width, placement: "beside" };
  return { top: viewH - height - EDGE, left: viewW - width - EDGE, width, placement: "corner" };
}

export default function Coach(props: Props) {
  const { lesson, completed, spatialOpen } = props;
  const reducedMotion = useSyncExternalStore(reduced.subscribe, reduced.read, () => false);
  const keyHints = useSyncExternalStore(finePointer.subscribe, finePointer.read, () => false);
  const card = useRef<HTMLElement>(null);
  const changedAt = useRef(0);
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const copy = copyFor(lesson, props, geometry?.libraryHidden ?? false, keyHints);
  const { number, count } = lessonNumber(lesson);
  const handsOn = LESSONS.filter((entry) => entry.completesOn !== null);
  const showDemo = !(lesson === "preview" && props.playing);

  // Follows the target every frame: the editor moves as it is used (steps grow, panels open,
  // the page scrolls), and the spotlight and card move with it.
  useEffect(() => {
    const targets = targetsFor(lesson, spatialOpen);
    let frame = 0;
    const tick = () => {
      const spot = boxOf(targets ? firstVisible(targets.spot) : null, 6);
      const demo = boxOf(targets?.demo ? firstVisible([targets.demo.selector]) : null);
      const beside = boxOf(targets?.beside ? firstVisible(targets.beside) : null, 6);
      const next = placeCard(spot, card.current?.offsetHeight ?? 180, beside);
      const libraryHidden = firstVisible([LEARN_BUTTON]) === null;
      // Glide only to a new lesson's target. While a control is being used, follow it exactly.
      const glide = performance.now() - changedAt.current < GLIDE_MS;
      setGeometry((previous) =>
        previous &&
        previous.glide === glide &&
        sameBox(previous.spot, spot) &&
        sameBox(previous.demo, demo) &&
        previous.libraryHidden === libraryHidden &&
        close(previous.card.top, next.top) &&
        close(previous.card.left, next.left) &&
        close(previous.card.width, next.width)
          ? previous
          : { spot, demo, card: next, libraryHidden, glide },
      );
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [lesson, spatialOpen]);

  // Each lesson brings its control into view and gives it the keyboard, so it can be done
  // straight away with keys as well as the pointer. The intro and the end focus the card.
  useEffect(() => {
    changedAt.current = performance.now();
    const targets = targetsFor(lesson, false);
    const element = targets ? firstVisible(targets.spot) : null;
    if (element instanceof HTMLElement) {
      element.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduced.read() ? "auto" : "smooth" });
      element.focus({ preventScroll: true });
    } else {
      card.current?.querySelector<HTMLElement>("[data-main]")?.focus({ preventScroll: true });
    }
  }, [lesson]);

  // Escape outside the card (when nothing else wants it) brings the keyboard to the card.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (card.current?.contains(document.activeElement)) return;
      if (document.querySelector(".chooser, dialog[open], details.menu[open]")) return;
      event.preventDefault();
      card.current?.querySelector<HTMLElement>("[data-main], button")?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function exit() {
    if (props.canRestore && lesson !== "done") setConfirmExit(true);
    else props.onExit(false);
  }

  const place = geometry?.card ?? { top: -9999, left: -9999, width: CARD_WIDTH, placement: "center" as const };
  const status = number > 0 ? `Learn, ${number} of ${count}. ${copy.title}. ${copy.text}` : `Learn. ${copy.title} ${copy.text}`;

  return (
    <div className="learn-layer" data-lesson={lesson} data-glide={geometry?.glide || undefined}>
      {geometry?.spot ? (
        <div className="learn-spot" aria-hidden="true" style={geometry.spot} />
      ) : (
        <div className="learn-scrim" aria-hidden="true" />
      )}
      {geometry?.demo && showDemo && (
        <span
          key={lesson}
          className="learn-demo"
          data-kind={targetsFor(lesson, spatialOpen)?.demo?.kind}
          aria-hidden="true"
          style={{ top: geometry.demo.top + geometry.demo.height / 2, left: geometry.demo.left + geometry.demo.width / 2 }}
        />
      )}

      <section
        ref={card}
        className="learn-card"
        role="dialog"
        aria-modal="false"
        aria-labelledby="learn-title"
        aria-describedby="learn-text"
        data-placement={place.placement}
        style={{ top: place.top, left: place.left, width: place.width }}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          if (confirmExit) setConfirmExit(false);
          else exit();
        }}
      >
        <header className="learn-head">
          <span className="legend legend-ink">Learn</span>
          {number > 0 && (
            <>
              <span className="learn-progress" aria-hidden="true">
                {handsOn.map((entry) => (
                  <i key={entry.id} data-state={completed.includes(entry.id) ? "done" : entry.id === lesson ? "now" : undefined} />
                ))}
              </span>
              <span className="legend">
                {String(number).padStart(2, "0")}/{String(count).padStart(2, "0")}
              </span>
            </>
          )}
          <button
            type="button"
            className="learn-close"
            aria-label="Leave Learn"
            aria-keyshortcuts="Escape"
            data-hint="Leaves Learn. Restart it any time from Help."
            onClick={exit}
          >
            ×
          </button>
        </header>

        <p className="visually-hidden" aria-live="polite">
          {status}
        </p>

        {/* Keyed, so each lesson's words arrive with a short transition. */}
        <div key={`${lesson}-${props.playing}-${spatialOpen}`} className="learn-body">
          <h2 id="learn-title" className="learn-title">
            {copy.title}
          </h2>
          <p id="learn-text" className="learn-text">
            {copy.text}
          </p>
          {lesson === "intro" && <IntroDemo reducedMotion={reducedMotion} />}
          {lesson === "done" && (
            <ul className="learn-summary">
              {handsOn.map((entry) => (
                <li key={entry.id} data-done={completed.includes(entry.id) || undefined}>
                  {SUMMARY[entry.id]}
                </li>
              ))}
            </ul>
          )}
        </div>

        {confirmExit ? (
          <footer className="learn-actions learn-confirm" role="group" aria-label="Leave Learn">
            <p>Keep the pattern from Learn, or put back what you had?</p>
            <button type="button" className="small" data-main onClick={() => props.onExit(false)}>
              Keep this one
            </button>
            <button type="button" className="small" onClick={() => props.onExit(true)}>
              Put mine back
            </button>
          </footer>
        ) : (
          <footer className="learn-actions">
            {lesson === "intro" ? (
              <>
                <button type="button" className="small primary" data-main onClick={props.onNext}>
                  Start
                </button>
                <button type="button" className="small" onClick={() => props.onExit(false)}>
                  Not now
                </button>
              </>
            ) : lesson === "done" ? (
              <>
                <button type="button" className="small primary" data-main onClick={props.onFinish}>
                  Finish
                </button>
                <button type="button" className="small" onClick={props.onRestart}>
                  Start again
                </button>
              </>
            ) : (
              <>
                <button type="button" className="small" onClick={props.onBack}>
                  ← Back
                </button>
                {lesson === "channels" && spatialOpen ? (
                  <button type="button" className="small primary" data-main onClick={props.onNext}>
                    Next →
                  </button>
                ) : (
                  <button type="button" className="small" data-main disabled={lesson === "preview" && props.playing} onClick={props.onNext}>
                    Skip
                  </button>
                )}
              </>
            )}
          </footer>
        )}
      </section>
    </div>
  );
}

/** The intro's demonstration: the pattern Learn builds, playing on the spatial view's 2D controller. */
function IntroDemo({ reducedMotion }: { reducedMotion: boolean }) {
  const elapsedMs = useLoopingPlayback(LEARN_PATTERN, 900);
  return (
    <figure className="learn-figure">
      <Controller2D state={channelState(LEARN_PATTERN, elapsedMs, LEARN_PATTERN.steps.length - 1)} reducedMotion={reducedMotion} />
      <figcaption className="legend">
        {LEARN_PATTERN.name} · {totalDurationMs(LEARN_PATTERN)} ms · simulated
      </figcaption>
    </figure>
  );
}
