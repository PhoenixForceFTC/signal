# SIGNAL Learn

SIGNAL Learn is Studio's optional first-time guide. It teaches by doing: each lesson points at a real control in the editor, and it ends when the learner uses that control. There are no slides, no account and no gate. Nobody has to take it, and Studio works the same with it closed.

It lives in `studio/src/learn/`: `lessons.ts` holds the rules (plain functions, tested), and `Coach.tsx` is the card and spotlight, downloaded only when Learn starts (about 9 KB).

## Getting to it

- **First visit:** a quiet line in the masthead, "New here? Learn SIGNAL · 90 s", with × to hide it. It never opens anything by itself, and it is not shown to anyone who already has saved patterns.
- **From a link:** Studio's address ending `#learn` (`studio/#learn`) opens Learn straight away. The homepage's *Learn it in 90 s* and Start's *guided tour* use it.
- **Any time:** **Help → Learn SIGNAL**. After finishing once, the entry says "✓ Again".

## The lessons

Learn builds one pattern around one FTC moment: *the intake grabs a game piece, and the driver feels it without looking away from the field.* The preset for that is **Object acquired**, a swell that ends firm.

| # | Lesson | Points at | Ends when the learner… |
| --- | --- | --- | --- |
| – | Intro: what tactile feedback is for, with the pattern playing on the spatial view's 2D controller | – | presses **Start** (or **Not now**) |
| 01 | Start from a preset | Object acquired in the library (the library button first on narrow screens) | opens any pattern from the library |
| 02 | Height is strength | the selected step, with a drag-down demonstration on its top handle | changes any step's strength (drag, ↑ ↓, field or stepper) |
| 03 | Width is time | the selected step, with a drag-right demonstration on its edge | changes any step's length (drag, `[` `]`, field or stepper) |
| 04 | One motor in each grip | **Spatial view** | opens the spatial view (if it is already open, **Next**) |
| 05 | Try it | **Play** | presses Play. The lesson stays until the pattern has finished playing |
| 06 | Put it on the robot | **Copy Java** | copies or downloads FTC SDK Java. If SIGNAL Core is chosen, it asks for FTC SDK first |
| – | Your pattern: a checklist of what was done | – | **Finish** or **Start again** |

A drag counts when it is released, not on its first pixel, and a drag cancelled with Escape does not count. Doing something other than what the lesson asks is fine: it is simply not counted, so a learner can explore without being pushed along.

Nothing needs hardware. Play uses whatever output is available, which is the screen when there is no controller. The spatial view is labelled as a simulation.

## Always in control

- **Skip** moves on without counting the lesson; **← Back** goes back one; **×** or Escape in the card leaves; **Start again** restarts. Every control is a button that works from the keyboard.
- **Keyboard:** each lesson moves focus to its control, so the lesson can be done with keys straight away (Enter on the preset, ↑ ↓ on the step, `]`, Enter on Spatial view, Enter on Play, Enter on Copy Java). Escape anywhere outside the card brings focus to the card. Each lesson is announced to screen readers.
- **Reduced motion:** the spotlight and card move without gliding, the gesture demonstrations become still arrows, and the intro controller does not loop.

## Your work is safe

- Learn never touches saved patterns. It does not save anything except its own flag.
- What was in the editor when Learn started is remembered. Leaving Learn part-way through, when that was your own work (edited, saved or imported), asks: **Keep this one** or **Put mine back**. Putting it back is an ordinary edit, so Undo returns to the Learn pattern.
- Every change made during Learn is in the normal undo history, so Undo steps back through it.
- At the end, the pattern stays in the editor, ready to change, save or export.

## What is stored

`signal.learn.v1` in local storage: `{ "completed": true|false, "invited": true|false }`. Nothing else. Blocked or broken storage counts as a first visit.

## Motion

| What | How | Why |
| --- | --- | --- |
| Spotlight | dims the page by 14% except the control; glides 240 ms to each new lesson's control, then follows it exactly | Shows where to look without hiding the editor |
| Card | rises 6 px over 240 ms; words slide in 4 px on each lesson | Marks a new lesson without a page change |
| Gesture demonstrations | a fingertip (ink ring edged in paper) presses, moves 22–28 px and lifts, every 1.6 s, beside a small "↓ drag" or "→ drag" tag | Shows the gesture rather than describing it, and stays legible on a black bar |
| Checklist | ticks appear one after another, 40 ms apart | A small reward at the end |

All of it is turned off under reduced motion.

## Checked, and not yet checked

Checked in headless Chrome at desktop and phone sizes, with scripted pointer and keyboard runs: every lesson completes by its action, drags count on release, playback holds the preview lesson, export copies FTC SDK Java, restore puts back the exact pattern, saved patterns stay unchanged, reduced motion turns the animations off, and the card stays on screen on a 390 px phone.

Not checked: **real first-time users** (the acceptance goal is that a beginner finishes unaided, which only a usability test can show), screen readers, real touch screens, and physical controllers.
