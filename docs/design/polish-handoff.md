# Handoff: polish pass on the Phase 005.5 redesign

For Claude Code, working in this repository on branch `studio-mvp`. The redesign (Stages 1–10) is committed as `0e94348`. This is a **polish pass**: tighten what exists, don't add features or change the product's direction. Ask Max before anything larger than the items below.

## Read first

1. `AGENTS.md`: the project rules. They override anything here.
2. `docs/design/system.md`: surfaces, shared components, the evidence marks, and the "What SIGNAL does not do" audit.
3. `docs/design/direction.md` and `docs/interaction-design.md`: the visual and interaction rules, including Motion and Phones.
4. `docs/design/verification.md`: what was checked in Stage 10, how, and what was not.
5. As needed: `docs/learn.md` (SIGNAL Learn), `docs/spatial-view.md`, `docs/research/lab.md` (Lab design and audit), `docs/hardware.md`, `docs/design/landing.md`.

## Where things are

| Area | Code |
| --- | --- |
| Studio shell, state, undo, Learn wiring | `studio/src/App.tsx` |
| Timeline (drag, insert, FLIP motion, keyboard) | `studio/src/components/Timeline.tsx` |
| Selected step panel, number fields | `components/StepControls.tsx`, `components/NumberField.tsx` |
| Library (and its phone sheet) | `components/Library.tsx` |
| Help menu, Hardware support, brand pieces | `components/HelpMenu.tsx`, `HardwareDialog.tsx`, `Brand.tsx`, `preview/support.ts` |
| SIGNAL Learn | `src/learn/lessons.ts` (rules, tested), `src/learn/Coach.tsx` (lazy) |
| Spatial view | `src/spatial/` (3D scene lazy-loaded) |
| Lab | `src/lab/` (`Layout.tsx`, `Charts.tsx`, `scale.ts`, `lab.css`) |
| Pure logic | `src/domain/` — no React, no browser APIs |
| All Studio styles | `src/styles.css` (tokens at the top; a phone section near the end) |

## Run and check

```bash
cd studio
npm ci            # the lockfile was last regenerated on Linux; confirm it installs cleanly on macOS
npm test && npm run lint && npm run typecheck && npm run build
npm run dev       # look at 1440, 1024 and 390 px wide, with keyboard and with reduced motion on
```

`spec/`, `core/` and `examples/` must stay byte-for-byte unchanged: `git diff 26ff82f -- spec core examples` should print nothing.

## Polish list

Do these in order, one small commit-sized change at a time. Each says where to look and when it is done.

### 1. Docs that drifted
- The focus ring is now `--signal-text` (5.1:1), not signal orange (2.9:1). Update `docs/interaction-design.md` (Colour) and `docs/design/direction.md` (Rules, "One orange").
- `docs/design/direction.md` → Open questions is out of date: fonts are self-hosted, Lab has been restyled, the vocabulary is in the library. Mark them resolved, with where.
- Done when: no doc describes behaviour the code no longer has. Grep for "focus ring", "Source", "SIGNAL Lab link" in `docs/` and `README.md`.

### 2. Learn on touch screens
- `learn/Coach.tsx` lesson copy says "Keys: ↑ ↓" and "Keys: [ ]" on phones too. Show the key hint only when a fine pointer is present (`matchMedia('(pointer: fine)')`).
- On phones the first-visit invitation row (`.learn-invite` in the phone block of `styles.css`) indents its link; align it with the masthead's left edge.
- Done when: Learn at 390 px reads cleanly with no keyboard words; desktop copy is unchanged; `learn/lessons.test.ts` still passes.

### 3. Reaching presets on phones
- Verification found the phone workflow one tap longer than before (presets live in a sheet). Small fixes within the current design: when the sheet opens, scroll it so the current pattern's group is at the top; make sure group headings are sticky inside the sheet so long scrolls keep context.
- Don't move presets back onto the first screen without asking Max; that's a design decision.
- Done when: opening the sheet on a 390 × 844 screen shows the current pattern without scrolling; Escape, Close and tapping outside still close it and return focus to the bar.

### 4. Playhead visibility
- The orange playhead line is 2.87:1 on paper. Try 3 px, or a 1 px ink edge beside the orange, keeping orange the only colour that means "live". It must not move layout or change timing.
- Done when: the playhead reaches 3:1 against its neighbours (or a reasoned note in `verification.md` explains why not), and reduced motion still hides it.

### 5. Small visual consistency checks
- Every control at least 44 px on `(pointer: coarse)`; nothing rounded, no soft shadows, no new colours outside the tokens (see the audit table in `system.md`).
- Step × delete is now a `<span>` (pointer-only, `aria-hidden`), so check its hover and touch feedback still read as a control.
- Done when: a quick sweep at 390, 820 and 1440 px finds nothing new; any fix lands in `styles.css`.

### 6. Ask Max first
- **Repo hygiene:** the `Claude outputs/` screenshot folder was committed in `0e94348`. Ask whether to remove it from the repo (the curated screenshots are in `docs/design/audit/`).
- **Browser tests in the repo:** Stage 10's Playwright checks lived outside the repo. Adding `@playwright/test` is a new dev dependency; propose a small suite (editor flow, JSON round trip, Java copy = download, playback cancel, Learn completion, phone sheet) and wait for a yes.
- **Bundle:** the 3D spatial view chunk is 943 KB (lazy). Check whether `three` is tree-shaken properly before proposing anything bigger.

## Rules for this pass

- Follow `AGENTS.md`: no commits, pushes or merges without Max's say-so; don't rewrite large parts of the code; don't touch unrelated files; no new dependencies without approval; strict TypeScript; domain logic stays free of UI.
- Design rules: radius 0; one orange, and it means live; no shadows, gradients, cards or pills added; 44 px touch targets; motion follows the Motion table, and reduced motion stays still.
- Studio is the centre. Lab stays under Help → Research, tagged Experimental, never in primary navigation.
- Every hardware claim keeps its evidence mark (□ ▨ ■). Nothing is physically verified yet: never mark it so.
- **Honesty:** say exactly what was checked and how. Don't claim usability testing, screen-reader testing, real-device testing or physical hardware testing unless a person actually did it. Those are still open and belong to Max and the team.

## When done

Report, briefly: what changed (by item), the test, lint, type and build results, the `spec/core/examples` diff check, which screen sizes you looked at, and what you did **not** check. Update `docs/design/verification.md` if a result there changed.
