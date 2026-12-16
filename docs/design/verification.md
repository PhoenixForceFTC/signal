# Redesign verification (Phase 005.5, Stage 10)

What was checked before closing the redesign, how, and what was not. Run on 15 December 2026 against the uncommitted working tree on `studio-mvp`, compared with commit `26ff82f`, the last commit before the redesign.

**Not done:** no usability test with people, no screen-reader session, no real phone or tablet, no physical controller, Driver Station or robot. Everything below is automated or scripted, in headless Chrome.

## Summary

| Area | Result |
| --- | --- |
| Automated tests (Vitest) | 24 files, 340 tests pass (the baseline commit has 211 tests in 19 files) |
| Type checking (`tsc --noEmit`), lint (`eslint .`) | Clean |
| Production build (`npm run build`) | Passes. Studio chunk 74 KB (33.6 KB before), CSS 50 KB (13.6 KB before). Learn's coach (9 KB) and the 3D spatial view (943 KB) load only when opened |
| Shared pattern specification | `spec/`, `core/` and `examples/` are byte-for-byte unchanged since `26ff82f` (`git diff` empty) |
| Export output | For all 18 presets and FTC vocabulary patterns, the JSON, FTC SDK Java and SIGNAL Core Java that Studio generates are identical before and after the redesign |
| SIGNAL Core compatibility | SIGNAL Core's own source, compiled with `javac` 21, reads every exported JSON file to a pattern equal to the exported Core Java class (18 of 18), and its 12 built-in `Patterns` equal Studio's presets (12 of 12) |
| SIGNAL Core's own test suite | **Not run here**: Gradle and Maven downloads are blocked in this environment. Core's code is unchanged since its last recorded run (test reports in `core/build`, 13 December 2026) |
| Accessibility scan (axe-core 4, WCAG 2.2 AA rules) | No violations on 7 screens after fixes (below) |
| Keyboard and focus | Every Tab stop visible with a focus ring; dialogs take and return focus |
| Reduced motion | No movement; only short opacity fades remain |
| Layout stability | Cumulative layout shift 0.0001 on load, under 0.001 during playback and editing |

## Defects found by this verification, and fixed

| Defect | Fix |
| --- | --- |
| A step's × delete button sat inside its listbox option (axe `nested-interactive`, serious) | The × is now a pointer-only mark, hidden from assistive technology; Delete, Backspace and the ··· menu delete from the keyboard |
| Closing Hardware support or Keyboard shortcuts opened from Help left focus on the page body | Help focuses its own button before opening a dialog, so focus returns there |
| Signal orange focus ring is 2.87:1 on paper, under the 3:1 WCAG 1.4.11 asks of a focus indicator | Focus rings use `signal-text` orange (5.07:1). Signal orange itself stays reserved for live state |
| Under reduced motion, colour and opacity transitions on pseudo-elements still ran | The reduced-motion rule now covers `::before` and `::after` |
| On phones, the pattern bar's "Close" label behind the open pattern sheet failed contrast through the scrim | Hidden while the sheet is open; the sheet has its own Close |

## Polish pass (after `0e94348`)

Checked in the in-app browser (Chromium) at 390 × 844 with touch emulation, 820 × 1180 and 1440 × 900 with a mouse. Touch at 820 px cannot be emulated there, so it was checked by applying Studio's own `(pointer: coarse)` rules to the page and measuring. Still no real device, screen reader or user.

| Found | Changed |
| --- | --- |
| On touch screens wider than 760 px (tablets), the 44 px sizes for text links (Learn invitation, Save current, Download, Copy line, Keyboard shortcuts), the FTC vocabulary and "Show the file" disclosures, the name and description fields, the sliders and the steppers applied only to phones | The same sizes now apply to any `(pointer: coarse)` screen. Phones are unchanged; mouse layouts are unchanged |
| The − and + steppers were 42 px tall inside their 44 px field | Their hit area now covers the field's 1 px border: 44 px, nothing drawn differently |
| The phone sheet opened at the current pattern's row only, and group headings scrolled away | It opens with the current pattern's group at the top (unfolding the FTC vocabulary if needed), and group headings stay in view while their rows scroll |
| The step × gave no feedback while pressed on touch | It turns ink while pressed, as it does on hover |
| The spatial view at 800 to 1240 px wide put the stage beside the readouts, squeezing it to under 200 px and cropping the 3D controller; the 3D/2D/Reset view tools ran into the Simulation label | The view now stacks by its own width (a container query at 640 px), not the window's. At 800 px the stage is 414 × 240 px and nothing overlaps |
| Learn's fingertip was a pale ring with an ink arrow, and on the black strength bar the arrow was ink on ink | The fingertip is an ink ring edged in paper, and the direction is a small labelled tag ("↓ drag", "→ drag") on paper, legible on bars and on paper |
| The 2D controller (Spatial view 2D, Learn's intro, the homepage) was three rounded rectangles | It is traced from the 3D model's front view: paper grips and touchpad, an ink middle down the inside of each grip, solid d-pad and plain face buttons, no brand marks. As in 3D, each grip's lower half fills with its motor (labelled M1 and M2), and the rings spread from under the grips |
| The 3D controller was a slab with two capsules for grips, which read as a toy | It is "PS5 Controller" by Taohid Animation (CC BY 4.0), slimmed to 1.2 MB, logo removed, drawn in paper and ink. The lower half of each grip warms toward orange with its motor; the credit is under the view |
| The 3D view's contact shadow was a blurred radial gradient, against the no-gradients rule | Removed. The ripples sit on the floor plane instead |
| After playback stopped, the last ripples froze on screen (the scene only draws on demand when stopped) | Ripples clear and the controller returns to rest when playback stops |
| On a phone the 3D controller was cropped at the top, under the 3D/2D tools | The starting camera backs off on narrow stages, so the whole controller fits at 375, 800 and 1440 px |

**Still under 44 px on touch:** the number text inside each Strength and Duration field (42 px within a 44 px bordered field), and the timeline's "+" inserters, whose 44 px hit area is overlapped by about 1 px at its edges by the neighbouring bar and step (measured 42 to 43 px).

## Screenshots

Before (`26ff82f`) and after, at 1440 × 900, 1024 × 768 (touch) and 390 × 844 (phone), in `audit/verification/`:

- `compare-studio-desktop.png`, `compare-studio-tablet.png`, `compare-studio-mobile.png`, `compare-lab-desktop.png`
- Full pages after: `after-studio-desktop-full.png`, `after-studio-tablet-full.png`, `after-studio-mobile-full.png`, `after-lab-mobile.png`; and `before-studio-mobile-full.png`

The Stage 1 audit's own baseline captures are in `audit/` (`studio-desktop.png`, `studio-tablet-full.png`, `studio-phone-full.png`, `lab-desktop-full.png`).

## Original and redesigned workflow

One scripted task on both versions: open Heartbeat, select step 1, set its strength to 60%, add a pause after it, play it to the end, copy FTC Java. "Scrolling" is how far the page had to move to bring each control on screen.

| Screen | Before: actions, scrolling | After: actions, scrolling |
| --- | --- | --- |
| Desktop 1440 × 900 | 6, none | 6, none |
| Tablet 820 × 1180 | 6, 512 px (strength field off screen) | 7 (opening the pattern bar), none |
| Phone 390 × 844 | 6, 936 px | 7, 1041 px (Heartbeat is near the end of the pattern sheet; the strength field is below the output) |

What this shows, honestly:

- On desktop the task costs the same number of actions; the redesign's gains there are in feedback, motion and the editor, not in fewer clicks.
- On tablets every control is reachable without scrolling, for one extra tap.
- On phones the redesign is **not shorter** for this task: one extra tap to open the pattern sheet, and about the same scrolling. The original showed every preset on the first phone screen; the redesign shows the current pattern, the timeline and Play first and puts presets one tap away. Whether that is better for beginners is a question for a usability test, which has not been done.
- The final Java differs between versions only because the editors behave differently: the old "Add pause" appended the pause at the end, the redesign's "Add after" inserts it after the selected step. For identical patterns the generated Java is identical (above).

## Editor functionality

Scripted in the browser after the final build; all passed, with no page errors:

- **Steps:** select, drag strength and duration, keyboard (↑ ↓ [ ] ← → Home End, P, Shift P, Enter, ⌘/Ctrl D, Delete), insert in gaps and at the end, draw, pulse/pause switch, steppers and typed values, ··· menu, × delete with its fade, Escape cancelling a drag, Undo and Redo with their labels.
- **JSON:** an edited pattern ("Lift up") downloaded as `LiftUp.signal.json`; Copy JSON is the same text; importing the file restores the same name and steps; an invalid file is refused with its reasons and leaves the editor unchanged.
- **Java:** Copy Java equals Download for both targets (`LiftUpRumble.java`, `LiftUpPattern.java`), with every step present.
- **Preview playback and cancellation:** Play and Stop; Space starts; any edit stops playback; opening another pattern stops it; an 80 ms pattern ends by itself after about 90 ms; rapid Play/Stop/Play leaves exactly one playback running. Playback on a controller is simulated only.
- **Also re-run:** the Stage 7 motion and insertion checks, the spatial view checks (lazy loading, sync with playback, 2D and no-WebGL fallback), SIGNAL Learn by pointer and by keyboard, data preservation (an unsaved edit and a saved pattern survive Learn exactly), the phone layout at 320 to 820 px with no sideways page scroll, and a complete SIGNAL Lab session with sound output.

## Keyboard and focus

- The first 45 Tab stops run in visual order: Learn invitation, Help, + New, the library, the pattern name and description, the timeline, Add, Play, output, Spatial view, the step fields, Advanced, Export. None is invisible and every one shows a 2 px focus ring.
- Keyboard shortcuts (`?`) take focus into the dialog and Escape returns it to the step. Hardware support, opened from Help by keyboard, returns focus to Help.
- SIGNAL Learn moves focus to each lesson's control and announces the lesson.

## Colour contrast

axe found no contrast failures on: Studio desktop, Studio phone, the phone pattern sheet, Hardware support, the Learn intro, Lab's session form and Lab's results with a session open. Token pairs, measured:

| Text or mark | On | Ratio |
| --- | --- | --- |
| ink | paper (surface) | 16.45 |
| ink-2 | paper | 10.07 |
| ink-muted | paper | 4.85 |
| signal-text (errors, focus ring) | paper | 5.07 |
| ink-2 | surface-2 (export rail) | 9.11 |
| ink-muted | surface-2 | 4.39: **fails 4.5**, which is why the rules forbid it there; axe found no use of it |
| ink | signal orange (live fills) | 5.73 |
| signal orange playhead | paper | 2.87 for the orange alone. **Changed in the polish pass:** the 2 px orange line now has a 1 px ink leading edge, so the playhead reaches at least 5.73:1 against everything it crosses (ink on paper 16.45, on surface-2 14.89, on the Intensity trim 7.71, on signal orange 5.73; orange on ink bars 5.73). No new colour, layout shift during playback 0.00004 |

## Reduced motion

With `prefers-reduced-motion: reduce`, while opening patterns, editing, inserting, deleting, playing, opening Advanced and the spatial view: no transform or movement runs; the playhead is hidden (the playing step still highlights); Learn's demonstrations are still. What remains are four short opacity fades (a readout tick, a panel appearing, a pattern arriving), none longer than 240 ms and none moving anything.

## Layout stability

Cumulative layout shift, counting every shift: 0.0001 on load; 0.05 when opening another pattern (the title and timeline change size, after a click); 0.0006 over 1.5 s of playback; 0.0004 while editing. Playback moves nothing but the playhead.
