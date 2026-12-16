import { useCallback, useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { loopPosition, type LoopPosition } from "./motion";

/*
 * Motion for the public pages: the Motion setting, and the small hooks that start motion when
 * something comes into view and stop it when it leaves. See docs/design/motion.md.
 */

// ---------- The Motion setting ----------

const KEY = "signal.site.motion";
const REDUCED = "(prefers-reduced-motion: reduce)";
type Choice = "on" | "off" | null;

let choice: Choice = null;
let started = false;
const listeners = new Set<() => void>();

function readChoice(): Choice {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "on" || value === "off" ? value : null;
  } catch {
    return null;
  }
}

const systemReduced = (): boolean => typeof window !== "undefined" && window.matchMedia?.(REDUCED).matches === true;

/** On unless the person turned it off, or, if they never chose, unless the system asks for less. */
export const motionOn = (): boolean => (choice === null ? !systemReduced() : choice === "on");

function publish() {
  document.documentElement.dataset.motion = motionOn() ? "on" : "off";
  listeners.forEach((listener) => listener());
}

/**
 * Call once, before the first render, so the CSS knows from the first frame whether to animate:
 * everything that arrives is written as `html[data-motion="on"] ...`, so without this nothing is
 * ever hidden waiting for an animation.
 */
export function initMotion() {
  if (started || typeof window === "undefined") return;
  started = true;
  choice = readChoice();
  window.matchMedia?.(REDUCED).addEventListener("change", publish);
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY) return;
    choice = readChoice();
    publish();
  });
  publish();
}

export function setMotion(on: boolean) {
  choice = on ? "on" : "off";
  try {
    window.localStorage.setItem(KEY, choice);
  } catch {
    // Only a preference: if the browser refuses, it lasts until the page closes.
  }
  publish();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useMotion(): boolean {
  return useSyncExternalStore(subscribe, motionOn, () => false);
}

// ---------- Where things are ----------

/** True while the element is on screen (or, with `once`, from the first time it is). */
export function useInView(
  ref: RefObject<Element | null>,
  { threshold = 0.15, rootMargin = "0px", once = false }: { threshold?: number; rootMargin?: string; once?: boolean } = {},
): boolean {
  const [inView, setInView] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        setInView(entry.isIntersecting);
        if (entry.isIntersecting && once) observer.disconnect();
      },
      { threshold, rootMargin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, threshold, rootMargin, once]);
  return inView;
}

const subscribeVisibility = (listener: () => void) => {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
};

/** False while the tab is hidden: nothing should play to nobody. */
export function usePageVisible(): boolean {
  return useSyncExternalStore(subscribeVisibility, () => document.visibilityState !== "hidden", () => true);
}

/** True while a media query matches, such as the desktop layout. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", listener);
      return () => list.removeEventListener("change", listener);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * Marks every `[data-reveal]` element under `root` with `data-inview` the first time it comes
 * into view, so its CSS arrival runs once. Elements added later (a new step in Start) are
 * picked up too. `enabled` holds everything back, for example while Start's opening plays.
 */
export function useRevealAll(root: RefObject<HTMLElement | null>, enabled = true) {
  useEffect(() => {
    const container = root.current;
    if (!container || !enabled) return;
    const reveal = (element: Element) => element.setAttribute("data-inview", "");
    if (typeof IntersectionObserver === "undefined") {
      container.querySelectorAll("[data-reveal]").forEach(reveal);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          reveal(entry.target);
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.01 },
    );
    const watch = () => container.querySelectorAll("[data-reveal]:not([data-inview])").forEach((element) => observer.observe(element));
    watch();
    const mutations = new MutationObserver(watch);
    mutations.observe(container, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [root, enabled]);
}

/**
 * How far an element has travelled through the viewport: 0 when its top meets the bottom of the
 * screen, 1 when its bottom meets the top. Scroll-linked, so the visitor is always in control.
 */
export function useScrollProgress(ref: RefObject<Element | null>, enabled = true): number {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      const span = box.height + window.innerHeight;
      setProgress(Math.min(1, Math.max(0, (window.innerHeight - box.top) / span)));
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(measure);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ref, enabled]);
  return progress;
}

/**
 * Milliseconds since `active` last became true, frame by frame, stopping at `durationMs` and
 * holding there: a diagram that plays once on arrival. With Motion off it is always
 * `durationMs`, the last frame.
 */
export function useSequence(active: boolean, durationMs: number, motion: boolean): number {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!active || !motion) return;
    let start = -1;
    let frame = requestAnimationFrame(function step(now) {
      if (start < 0) start = now;
      const since = Math.min(durationMs, now - start);
      setMs(since);
      if (since < durationMs) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [active, durationMs, motion]);
  return motion ? ms : durationMs;
}

// ---------- Playing patterns ----------

interface Run {
  readonly id: number;
  readonly plays: number;
}

export interface PatternLoop extends LoopPosition {
  /** True from a run's first frame until it rests or is stopped. */
  readonly running: boolean;
  /** Plays the pattern `plays` times (once by default), starting now. */
  run: (plays?: number) => void;
  /** Stops at once and rests. */
  stop: () => void;
}

const RESTING = (lengthMs: number): LoopPosition => loopPosition(Infinity, lengthMs, 0, 0);

/**
 * Plays a pattern's timeline a few times, then rests: "arrive, perform, rest". With `autoplay`
 * it starts by itself the first time it may, and never again by itself, so nothing loops
 * forever. `allowed` (on screen, tab visible) pauses a run; coming back starts it over.
 */
export function usePatternLoop(
  lengthMs: number,
  { autoplay = false, allowed = true, plays = 3, gapMs = 1600 }: { autoplay?: boolean; allowed?: boolean; plays?: number; gapMs?: number },
): PatternLoop {
  const [run, setRun] = useState<Run | null>(null);
  const [autoplayed, setAutoplayed] = useState(false);
  const [tick, setTick] = useState<{ id: number; sinceMs: number } | null>(null);

  // The first time autoplay may start, start a run of `plays`.
  const wantsAuto = autoplay && allowed && !autoplayed;
  useEffect(() => {
    if (!wantsAuto) return;
    const frame = requestAnimationFrame(() => {
      setAutoplayed(true);
      setRun((current) => ({ id: (current?.id ?? 0) + 1, plays }));
    });
    return () => cancelAnimationFrame(frame);
  }, [wantsAuto, plays]);

  // Drive the run frame by frame until it ends. Times come from the frame clock, never render.
  useEffect(() => {
    if (!run || !allowed) return;
    const total = run.plays * (lengthMs + gapMs) - gapMs;
    let start = -1;
    let frame = requestAnimationFrame(function step(now) {
      if (start < 0) start = now;
      const sinceMs = now - start;
      setTick({ id: run.id, sinceMs });
      if (sinceMs < total) frame = requestAnimationFrame(step);
      else setRun((current) => (current?.id === run.id ? null : current));
    });
    return () => cancelAnimationFrame(frame);
  }, [run, allowed, lengthMs, gapMs]);

  const start = useCallback((count = 1) => setRun((current) => ({ id: (current?.id ?? 0) + 1, plays: count })), []);
  const stop = useCallback(() => setRun(null), []);

  const sinceMs = run && allowed && tick?.id === run.id ? tick.sinceMs : null;
  const position = run && sinceMs !== null ? loopPosition(sinceMs, lengthMs, gapMs, run.plays) : RESTING(lengthMs);
  return { ...position, running: run !== null && sinceMs !== null, run: start, stop };
}
