# Interaction design

How SIGNAL Studio behaves and why. The goal: someone who has never designed haptics can make, adjust and export a useful pattern in 30 seconds.

## Four actions, one screen

The screen is organised around four numbered actions: **01 Choose → 02 Customize → 03 Experience → 04 Export**. There are no pages or tabs, and no tutorial stands in the way: [SIGNAL Learn](learn.md) is optional, under **Help**, and works inside this same screen. Each area carries its number as a small legend, and the info line at the bottom says "Choose a pattern, shape it, play it to feel it, then copy the Java" until the pointer or focus lands on something.

- **01 Choose**, the left rail: every preset, drawn at its true length on one shared scale, so a tap looks short and Endgame looks long. The FTC vocabulary, the research set shared with SIGNAL Core and Lab, is folded at the bottom. Saved patterns and **Save current** sit here too, next to the list they add to.
- **02 Customize**, the centre: a title block (name, description, length, steps), the timeline, the selected step's fields, and the whole-pattern sliders. Undo, Redo and Revert sit at the top of this area.
- **03 Experience**, directly under the timeline: Play, where it plays ("On"), and one line saying what that output keeps and loses, or asking "Did you feel it?" afterwards. The browser's four facts are folded under **Evidence**.
- **04 Export**, the right rail: the target, **Copy Java** as the one primary button, then only the steps that target needs, and the pattern file.

Layout by width:

- Above 1240 px: three columns, Choose, Customize with Experience, and Export.
- From 1240 px down: Choose folds into a bar above the editor showing the current pattern. Opening it shows the whole library, and picking a pattern folds it again. Customize and Export stay side by side.
- Below 760 px: a phone layout of its own (below).
- Any touch screen, at any width: every control is at least 44 px tall, and the timeline's "+" and × have 44 px hit areas around unchanged marks.

### Phones

A phone is used to pick a pattern and feel it far more than to build one from scratch, so the phone layout puts those first without taking anything away.

| Priority | On a phone |
| --- | --- |
| Choose | The current pattern is a 56 px bar at the top. It opens the whole library as a sheet from the bottom of the screen: 52 px rows, a Close button, Escape and a tap outside also close it, and the page behind does not scroll. Focus goes to the pattern in use |
| Play and Copy Java | A dock pinned to the bottom, 52 px tall, always in reach. Play in 03 Experience is not repeated |
| The timeline | Full width, the only thing that may scroll sideways. Lanes are 168 px tall; the axis labels drop to numbers |
| The selected step | A panel under the output: Pulse/Pause, Strength and Duration as full-width fields with 44 px − and + on each side and a number you can type, then Add after and ···. Typing a value always remains an alternative to dragging |
| Output and spatial view | Output choice full width with its note under it; Spatial view as a full-width toggle |
| Whole pattern and Advanced | One setting per row; Advanced (motors, snap) opens in place under it |
| Export | Unchanged in order; links and buttons grow to 44–48 px |
| Masthead | One row: wordmark and Help. The output lamp appears only while playing. The first-visit Learn invitation takes its own 44 px row. Help opens as a full-width panel |

Nothing is hidden on phones without another way to it: the info line's hints are not shown (no pointer to describe), but every action they mention has a visible control, and keyboard shortcuts stay in Help.

### Simple first, advanced when needed

There is one pattern model and one editor. Simple and advanced controls are different views onto the same steps, so every change goes through the same functions and the same undo history.

- **Always visible:** the timeline, Play and output, the selected step's Strength and Duration, + Pulse, + Pause, Intensity and Speed.
- **In the ··· menu:** Duplicate, Move earlier, Move later and Delete. Each also has a key.
- **Advanced** (remembered in this browser): Motors together or separate, and Snap. Separate motors shows a lane and a field per motor. A pattern that already drives the motors differently, such as "Shooter ready", always shows Advanced, because one lane cannot show it honestly.
- **Keyboard shortcuts:** press `?`, or use the link in the info line or in Advanced. They are no longer printed under the timeline.

### Help

**Help**, at the right of the masthead, holds **Learn SIGNAL**, **Keyboard shortcuts** and, under a **Research** heading, **SIGNAL Lab** with an *Experimental* tag. Lab used to be a link beside the output lamp, where every beginner saw it; it is now one click further away for the people who need it.

### The info line

Every control has a one-line `data-hint`. The info line at the foot of the screen shows the hint for whatever is under the pointer or has focus, and Studio's messages ("Java copied.", "Opened … Undo brings back what you had.") take its place for 8 seconds. Messages are announced to screen readers; hints are not, because they repeat what labels already say.

### Colour

Signal orange means live. At rest nothing is orange. The keyboard focus ring uses `signal-text`, a darker orange (5.07:1 on paper), because signal orange is 2.87:1, under the 3:1 a focus indicator needs. While a pattern plays, the playing step, the playhead and the output lamp in the masthead are orange, and nothing else is. Copy Java and Play are ink.

## The timeline is the real data

The FTC SDK plays a list of steps. Each step holds constant power on each motor for a whole number of milliseconds and cannot ramp. The timeline draws exactly that: rectangles, where width is time and height is power. Nothing is smoothed or interpolated. A fade, as in "Object released", is drawn and exported as separate steps of falling strength, because that is what the controller will actually do.

Every number on the timeline, including the values shown during a drag, is read from the pattern on each render, so the screen never shows a value the data does not hold.

**Three kinds of quiet, drawn three ways**

- **A pause** (both motors off) is hatched across its full height.
- **A motor that is off during a pulse** (separate motors only, as in "Mechanism jammed") gets a dashed floor and the label OFF. The other motor's bar shows what plays.
- **Very low strength** is never confused with off: any power above 0% is drawn at least 2 px tall.

**Reading it**

- **Strength axis** is marked 0, 50 and 100, with a line every 25%. Each lane is labelled, and with separate motors, the label says which lane the arrow keys change.
- **Time axis** shows about a fifth more time than the pattern, rounded up, so the pattern fills most of the plot and a step can still be dragged longer. The current snap size is printed under the axis.
- **Step lengths** are written under the bars as a chain of dimension lines. The selected step's is drawn in ink.
- **Pulses under 50 ms** have their length underlined, and the hint says why: a rumble motor may not spin up enough to be felt. They are allowed; the warning is information, not an error.
- **Selection:** the selected step is shaded, its edges run the full height, and its strength is printed on the bar. Hovering any step shows its strength.
- **Playback:** the playing step turns orange and an orange playhead sweeps across, labelled with the elapsed time. A 1 px ink edge leads the orange line so it stays visible over paper and over the orange step itself. With reduced motion, the playhead is hidden and only the playing step changes.

**Editing**

| To change | Pointer | Keyboard (on a selected step) | Typed |
| --- | --- | --- | --- |
| Select a step | Click it | ← → (Home, End) | — |
| Strength | Drag the bar up or down, or its top edge | ↑ ↓ 5% (Shift: 1%) | Strength field |
| One motor's strength | Drag in that motor's lane | 1 or 2, then ↑ ↓ (B for both) | Motor 1, Motor 2 fields |
| Duration | Drag the right edge | ] [ by the snap size (Shift: 1 ms) | Duration field |
| Order | Drag the bar or its length sideways | Alt ← → | ··· menu: Move earlier, later |
| Add a pulse or pause | "+" in any gap, then Pulse or Pause; + Pulse, + Pause in the slot after the last step | P, Shift P (after the selected step) | Add after: Pulse, Pause |
| Draw a new pulse | Drag in the slot after the last step: across for length, up for strength | — | — |
| Pulse or pause | — | — | Pulse / Pause switch on the selected step |
| Duplicate | — | Ctrl/⌘ D | ··· menu |
| Delete | × on the selected step, on hover | Delete or Backspace | ··· menu |
| Type exact values | — | Enter jumps to the fields | — |
| Undo, redo | — | Ctrl/⌘ Z, Ctrl/⌘ Shift Z, Ctrl Y | Undo, Redo |
| Play or stop | — | Space | Play |

- **While dragging,** a dark label beside the handle shows the exact value. When dragging a duration, faint lines mark each snap position, counted from the step's start. **Hold Shift** to drag without snapping. **Press Escape** to cancel: the step goes back to how it was and the drag leaves nothing in the undo history.
- **Dragging a bar** picks a direction after 5 px. Sideways moves the step, and a dark line shows where it will land. It moves only on release, so one drag is one undo step. Up or down changes strength relative to where the press started, so grabbing the middle of a bar does not make it jump. A press that does not move only selects. The length chain under the bars only moves steps, never changes strength.
- **Snapping** defaults to 10 ms. It can be 50 ms, 100 ms or off. With snapping on, strength snaps to 5% steps.
- **The scale holds still during a drag,** so nothing shifts under the pointer, and it rescales on release.
- **Touch:** the two handles have 44 px hit areas on touch screens; what is drawn stays the same size.
- **Accessibility:** the steps are one listbox with one Tab stop, and each step has a full spoken description, including a note on pulses under 50 ms. Keyboard changes are announced ("Strength 85%.", "Added a 100 millisecond pause."). Every drag has a keyboard and a typed alternative.

**Adding steps** follows patterns from block editors and piano rolls:

- **In the gaps.** A "+" sits on the length chain at the start and between every two steps. It is faint while the timeline is pointed at and solid on its own hover, and a dashed line shows exactly where the new step goes. Clicking it offers Pulse or Pause. Hover-only inserters are hard to find, so it is never the only way in.
- **After the last step** there is always a dashed slot with + Pulse and + Pause, so adding to the end never depends on hovering. Dragging in the slot draws a pulse: across sets its length, up sets its strength, a label shows both, Shift turns snapping off, and Escape cancels. The slot is the time the axis shows after the pattern, at least 150 ms.
- **From the step bar,** Add after: Pulse or Pause inserts after the selected step. Pointing at either button draws a dashed "new step" line on the timeline where it will go.
- **New steps copy their neighbours.** A new pulse copies the nearest pulse before it (or after it, at the start), strength, motors and length; a new pause copies the nearest pause. Only with no pulse or pause to copy does it fall back to 150 ms at 100%, or a 100 ms pause. In a run of 80 ms taps, a new tap is already 80 ms (`suggestStep` in `domain/transform.ts`, tested).
- **Pulse or pause** is a switch on the selected step. A pulse that becomes a pause keeps its length; a pause that becomes a pulse takes the strength of the nearest pulse. A pause has no Strength field, because it has no strength.
- **Steppers:** − and + beside each field move to the next multiple of 5% or 10 ms. The fields still take typing and ↑ ↓.

**Undo says what it will undo.** Next to the Undo button, a label names the last change ("step 2 strength", "adding a pause", "opening "Endgame""). The same words are on the button for screen readers, and after Undo or Redo the info line says what was undone. The labels are worked out from the history itself (`domain/changes.ts`), so they always match what will happen.

## Motion

Motion follows the 10100 Labs rules: three speeds (120, 240 and 480 ms), one curve (`cubic-bezier(0.2, 0, 0, 1)`), and only for a real change of state. It never makes anyone wait: nothing is blocked until an animation ends, and panels appear but do not animate away.

**Shapes move only when the structure changes, never while you drag or play.** When steps are added, deleted, moved, opened or undone, they slide from where they were to where they are (the FLIP technique: measure, invert, play, using transforms only), for 240 ms at most. During a drag, the bars follow the pointer exactly with no animation; during playback, the playhead is positioned from the preview engine's clock on every frame (checked: its drawn position matched the engine at every sample), and edits stop playback anyway. Numbers are never interpolated: every readout shows the new value at once, while the shapes settle.

| Moment | What moves | Why |
| --- | --- | --- |
| Hover, select | Tints fade in over 120 ms; handles and values appear | The eye follows the pointer |
| An edit by key, field, button or Undo | The changed steps flash dark and settle (480 ms) | Shows what the action touched, especially after Undo |
| Dragging | Nothing extra | The bar already follows the pointer; cues would lag it |
| Adding a step | It grows out of its gap with a small overshoot while the steps after it slide right (240 ms) | Shows where it went and what moved to make room |
| Deleting a step | It folds down where it was while its neighbours close the gap | Shows what left |
| Moving a step, or Undo and Redo | Steps slide from their old places to their new ones | The eye can follow each step |
| Opening a pattern, Revert | Bars rise left to right like meters (24 ms apart), and the title fades up | One thing was replaced as a whole, and its rhythm reads as it appears |
| Changing the selection | One frame glides from step to step (240 ms) | Continuity: the selection moves rather than jumping |
| Length, Steps | The new number ticks in (120 ms) | Counts, never morphs: no in-between numbers. Still while dragging |
| Menus, Advanced, Evidence, the shortcuts dialog | Fade in, moving 4 px from where they open | Shows where they came from |
| Play | The playing step turns orange and the playhead sweeps in real time. Each pulse "taps": a ring spreads from its bar and fades. The SIGNAL glyph in the masthead becomes a meter, its modules scaling with the strength of the step playing now | The tap marks each onset as the controller feels it; the glyph shows what the controller is doing from anywhere on the screen |
| Pointing at a library pattern | A line crosses its glyph at the pattern's real speed | A feel for its rhythm and length before opening it |
| Advanced | Slides open and closed by height | It is part of the editor, not a pop-up |
| Copy Java, Copy line | The button says "Copied" in place; Copy Java's foot fills with a bar (1.6 s) | Confirms the action where it happened |
| FTC SDK or SIGNAL Core | The instructions swap in | Shows the steps changed with the choice |
| Copy blocked | The button turns into a warning, shakes once and says to use Download | An error should be impossible to miss but not alarming |
| A typed value limited or ignored | The field's border warns, it shakes once, and a note says "Limited to 100%." | A changed value should never look like a silent typo |
| Pressing a button | It gives by 1 px | Tactile, like a key |

Cues are driven by state, not timers in components. Studio records a cue for each discrete change (`Cue` in `App.tsx`), and `changedSteps` in `domain/changes.ts` (tested) says which steps it touched. Drags record none.

**Reduced motion:** nothing moves. No step slides, grows or folds, the selection jumps, the glyph and taps stay still, and the playhead is hidden while the playing step still turns orange. Fades and colour changes remain, since they carry the same meaning without movement.

## Linked and separate motors

By default one **Strength** lane drives both motors. Most teams do not need to think about two motors, and the two motors differ from one controller to another.

- **Separate**, under Advanced, shows a lane per motor and a field per motor.
- A pattern that already drives the motors differently, such as "Shooter ready", always opens in separate view. One lane cannot show it honestly.
- Choosing **Motors together** on such a pattern sets each step to the stronger of its two powers. This is an ordinary edit, so Undo reverses it.

## Undo instead of "are you sure?"

Every change to the pattern, including opening another preset, goes into the undo history, up to 100 steps.

- One drag, one slider movement or one run of typing in the name is a single undo step.
- So Studio does not ask "discard your changes?" when you open something else. It says Undo will bring them back.
- Only deleting a saved pattern, or replacing a different saved pattern with the same name, still asks. Those change the browser's saved library, which undo does not cover.

## Presets

There are twelve presets in four groups: Taps, Status, Mechanisms and Rhythms. Drivers feel "how many and how long" much more reliably than "how strong", so no two presets share a rhythm. A test enforces this.

Opening a preset gives you a copy to change. The preset itself never changes. Once you edit it, a line above the title says where it came from ("Edited from Double tap."), and **Revert** beside it puts back the pattern as it was opened, and resets Intensity and Speed. It is an ordinary edit, so Undo brings the changes back.

## Overall intensity and speed

These scale every step on export and playback. The steps keep their own values, so dragging always edits real step values. What the sliders change is still drawn:

- **Intensity:** the part of each bar that will be cut on export is drawn flat grey, so the dark part is what plays. Flat grey, not hatched, so it cannot be mistaken for a pause.
- **Speed:** the title block shows the exported length under Length, and the playhead follows the scaled timing.
- **The selected step** shows its exported strength and duration under its title.

## Preview

Play always animates the playhead and highlights the playing step in signal orange, and lights the lamp in the masthead. Beside Play, **On** picks where else it plays: Auto, Controller, Phone vibration, Sound or Screen only. Each option says in one line what it keeps and what it loses, because a phone cannot show strength and a speaker cannot be felt.

- **Auto** uses a controller with rumble if one is connected, then phone vibration on touch devices, then the screen. It never picks Sound.
- **Unavailable outputs** stay in the menu with a short reason ("none found", "not supported"). Picking one says Play will use the screen, and why.
- **Four facts**, folded under **Evidence**, are listed for the chosen output: whether the browser has the API, what hardware it reports, what the browser said about playback, and whether you felt it. Studio asks "Did you feel it?" after a controller or vibration preview, because no browser can tell.

**Spatial view** (optional, beside the output picker) shows the same playback on a simulated controller: motor 1 in the left grip, motor 2 in the right, each lighting, shaking and rippling with its own strength for exactly the step's duration, with exact percentages beside it. When stopped it shows the selected step. It is labelled as a simulation; details in [spatial-view.md](spatial-view.md).

Nothing is guessed or simulated in the preview outputs themselves. Playback stops when you press Stop or Space, edit anything, change the output, hide the tab or leave the page. A controller that disconnects stops rumbling, and the screen carries on. The details are in [preview.md](preview.md).

## Export

Above Copy Java, **FTC SDK** and **SIGNAL Core** choose what the Java is for. FTC SDK is the default and needs nothing installed. SIGNAL Core exports a `Pattern` class and shows the lines that register and watch it. The instructions change with the choice, so each shows only what that path needs.

**Copy Java** is the only filled button in the Export rail. On phones, where Export is far down the page, Play and Copy Java also sit in a bar pinned to the bottom of the screen. Under it are the file name, the folder it belongs in, and the one line that plays it. The generated file is folded away until asked for, so beginners are not met with code. The pattern file can be copied, downloaded or opened. Saving in the browser lives in the library, under **Save current**.

## Known usability problems

- **Not tested with people.** The 30-second goal was checked by scripted clicks: New pattern, add a pause, add a pulse, drag a strength, rename, then Copy Java. That is seven actions. It still needs testing with a real beginner, and so does the four-action layout: whether the numbered legends and the info line are enough, and whether a beginner finishes [SIGNAL Learn](learn.md) unaided, are hypotheses.
- **Hints need a pointer or focus.** On phones the info line is hidden, so the hints are not available there; the controls they describe all have visible labels.
- **Two drags on one bar.** Sideways moves and vertical changes strength. A diagonal drag goes to whichever direction was larger in the first 5 px. This is easy to undo, but it is still untested with beginners.
- **Moving by drag needs room.** Dropping a step happens at the middle of each neighbour, so a long step must be dragged further to swap with it.
- **Narrow steps are hard to grab.** A 20 ms step in a long pattern can be a few pixels wide. Select it with the arrow keys and type values instead.
- **Drag limits:** a step cannot be dragged past the right edge of the timeline in one go. Release and drag again. With 50 or 100 ms snapping, dragging cannot make a step shorter than the snap size. Hold Shift, turn snapping off, or type the value.
- **Drawing adds only at the end.** A drawn pulse goes after the last step, and drives both motors equally even with separate motors shown. Use "+" in a gap to add elsewhere, then the Motor fields.
- **Touch:** the "+" inserters are always faintly visible on touch screens, where nothing hovers, and can sit over a step's length label.
- **Escape clears redo:** a cancelled drag leaves no undo step, but anything that could be redone before the drag started is gone.
- **Phones:** touch dragging was not tested on a real touch screen. Bars allow vertical page scrolling (`touch-action: pan-y`), so on touch, sideways drags move steps but up-and-down drags on a bar scroll the page. Use the top-edge handle or the Strength field for strength.
- **Unsaved work:** it is lost on reload. The browser warns before leaving a page with edits. Undo history is not saved.

## Hardware limits to remember

- **Not felt yet.** None of this has been tested on a physical controller, Driver Station or robot. Preset feel is a hypothesis.
- **Short steps:** rumble motors take time to spin up and down, so very short steps, roughly under 50 ms, may blur or not be felt. The heavy motor (motor 1) is likely slower than the light one.
- **Controllers differ.** The SDK sample notes that some controllers only respond to motor 1, at full power. The Logitech F310 has no rumble at all.
- **Browser preview is not the robot.** Chromium browsers play at most 5 seconds per effect, so Studio splits longer steps. Firefox and some others cannot rumble at all. Browser timing and motor response may differ from the Driver Station path.
- **Phones are not controllers.** Phone vibration is on or off, with one motor. Safari, and so every iPhone browser, has no vibration API.
