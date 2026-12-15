/**
 * SIGNAL Learn: a short guided first pattern, taught by doing it in the real editor.
 * Plain data and functions, so the rules can be tested without a browser.
 *
 * Each lesson ends when the learner does the real thing (opens a pattern, changes a strength,
 * presses Play...), never by reading. Any lesson can be skipped, and the learner can go back,
 * leave or start again at any time.
 */

import type { Step } from "../domain/pattern";
import { BLANK, PRESETS } from "../domain/presets";

/** The preset Learn starts from. The FTC moment it teaches: the intake closing on a game piece. */
export const LEARN_PATTERN = PRESETS.find((pattern) => pattern.name === "Object acquired") ?? BLANK;

export type LessonId = "intro" | "choose" | "strength" | "duration" | "channels" | "preview" | "export" | "done";

/** Things the learner does in Studio that can finish a lesson. */
export type LearnAction =
  | "opened-pattern"
  | "changed-strength"
  | "changed-duration"
  | "opened-spatial"
  | "started-playback"
  | "exported";

export interface Lesson {
  readonly id: LessonId;
  /** What finishes the lesson, or null for the intro and the end, which have buttons. */
  readonly completesOn: LearnAction | null;
}

export const LESSONS: readonly Lesson[] = [
  { id: "intro", completesOn: null },
  { id: "choose", completesOn: "opened-pattern" },
  { id: "strength", completesOn: "changed-strength" },
  { id: "duration", completesOn: "changed-duration" },
  { id: "channels", completesOn: "opened-spatial" },
  { id: "preview", completesOn: "started-playback" },
  { id: "export", completesOn: "exported" },
  { id: "done", completesOn: null },
];

export interface LearnState {
  /** The lesson on screen, or null when Learn is not running. */
  readonly lesson: LessonId | null;
  /** Lessons finished by doing them, not by skipping. */
  readonly completed: readonly LessonId[];
}

export const NOT_RUNNING: LearnState = { lesson: null, completed: [] };

export type LearnEvent =
  | { readonly type: "start" }
  | { readonly type: "next" }
  | { readonly type: "back" }
  | { readonly type: "exit" }
  | { readonly type: "did"; readonly action: LearnAction };

const indexOf = (id: LessonId) => LESSONS.findIndex((lesson) => lesson.id === id);
const after = (id: LessonId): LessonId => LESSONS[Math.min(indexOf(id) + 1, LESSONS.length - 1)]?.id ?? "done";
const before = (id: LessonId): LessonId => LESSONS[Math.max(indexOf(id) - 1, 0)]?.id ?? "intro";

export function learnReducer(state: LearnState, event: LearnEvent): LearnState {
  if (event.type === "start") return { lesson: "intro", completed: [] };
  if (event.type === "exit" || state.lesson === null) return NOT_RUNNING;
  const lesson = state.lesson;
  if (event.type === "next") return { ...state, lesson: after(lesson) };
  if (event.type === "back") return { ...state, lesson: before(lesson) };

  // Only the lesson on screen listens. Doing something else in the meantime is fine and is
  // simply not counted, so the learner can explore without being pushed along.
  if (LESSONS[indexOf(lesson)]?.completesOn !== event.action) return state;
  return { lesson: after(lesson), completed: [...state.completed.filter((id) => id !== lesson), lesson] };
}

/**
 * The lesson to show. Pressing Play finishes the preview lesson, but Learn waits for the
 * pattern to finish playing before moving on, so the learner sees (or feels) all of it.
 */
export function visibleLesson(state: LearnState, playing: boolean): LessonId | null {
  if (state.lesson === "export" && playing && state.completed.at(-1) === "preview") return "preview";
  return state.lesson;
}

/** Position for "03 / 06": the hands-on lessons only, not the intro and the end. */
export function lessonNumber(id: LessonId): { readonly number: number; readonly count: number } {
  const steps = LESSONS.filter((lesson) => lesson.completesOn !== null);
  return { number: steps.findIndex((lesson) => lesson.id === id) + 1, count: steps.length };
}

export interface LearnProgress {
  /** Finished Learn at least once. */
  readonly completed: boolean;
  /** Started it, or dismissed the invitation: stop inviting. */
  readonly invited: boolean;
}

const KEY = "signal.learn.v1";

/** Reads Learn's progress. Anything unreadable counts as a first visit. */
export function loadLearnProgress(storage: () => Storage): LearnProgress {
  try {
    const value: unknown = JSON.parse(storage().getItem(KEY) ?? "null");
    if (value && typeof value === "object") {
      const { completed, invited } = value as Record<string, unknown>;
      return { completed: completed === true, invited: invited === true };
    }
  } catch {
    // Blocked or corrupt storage: behave as on a first visit.
  }
  return { completed: false, invited: false };
}

/** Saves Learn's progress. Only a preference, so a refusal is ignored. */
export function saveLearnProgress(storage: () => Storage, progress: LearnProgress): void {
  try {
    storage().setItem(KEY, JSON.stringify(progress));
  } catch {
    // Not remembered; the invitation may show again.
  }
}

/** What an edit did, in Learn's terms: changed how strong a step is, how long, or both. */
export function editActions(before: readonly Step[], after: readonly Step[]): LearnAction[] {
  if (before === after || before.length !== after.length) return [];
  const actions: LearnAction[] = [];
  if (before.some((step, index) => step.motor1 !== after[index]?.motor1 || step.motor2 !== after[index]?.motor2)) {
    actions.push("changed-strength");
  }
  if (before.some((step, index) => step.durationMs !== after[index]?.durationMs)) actions.push("changed-duration");
  return actions;
}
