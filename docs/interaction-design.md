# Interaction design

How SIGNAL Studio behaves and why. The goal: someone who has never designed haptics can make, adjust and export a useful pattern in 30 seconds.

## Three stages, one screen

The screen is **01 Choose → 02 Shape → 03 Export**, read left to right. There are no pages, menus or tabs to find. The numbers say the order without needing a tutorial.

- On wide screens the stages are three columns.
- From 1240 px down, the preset library becomes a strip across the top, so Export stays beside the editor and Copy Java stays visible.
- Below 760 px the stages stack in order.

## The timeline is the real data

The FTC SDK plays a list of steps. Each step holds constant power on each motor for a whole number of milliseconds and cannot ramp. The timeline draws exactly that: rectangles, where width is time and height is power. Nothing is smoothed. A fade, as in "Object released", is drawn and exported as separate steps of falling strength, because that is what the controller will actually do.

| To change | Mouse | Keyboard (on a selected step) | Typed |
| --- | --- | --- | --- |
| Select a step | Click it | ← → (Home, End) | — |
| Strength | Drag the top edge | ↑ ↓ 5% (Shift: 1%) | Strength field |
| Duration | Drag the right edge | ] [ by the snap size (Shift: 1 ms) | Duration field |
| Order | — | Alt ← → | Earlier, Later |
| Duplicate | — | Ctrl/⌘ D | Duplicate |
| Delete | — | Delete or Backspace | Delete |
| Undo, redo | — | Ctrl/⌘ Z, Ctrl/⌘ Shift Z, Ctrl Y | Undo, Redo |
| Play or stop | — | Space | Play |

- **Pauses** are hatched, so silence looks intentional rather than empty.
- **Snapping** defaults to 10 ms. It can be 50 ms, 100 ms or off. With snapping on, strength snaps to 5% steps.
- **Scale during a drag:** the timeline shows a little more time than the pattern, so a step can be dragged longer. The scale holds still during a drag so nothing shifts under the pointer, and it rescales on release.
- **Accessibility:** the steps are one listbox with one Tab stop, and each step has a full spoken description. Every drag has a typed and a keyboard alternative.

## Linked and separate motors

By default one **Strength** lane drives both motors. Most teams do not need to think about two motors, and the two motors differ from one controller to another.

- **Separate motors** shows a lane per motor and a field per motor.
- A pattern that already drives the motors differently, such as "Shooter ready", always opens in separate view. One lane cannot show it honestly.
- Choosing **Linked** on such a pattern sets each step to the stronger of its two powers. This is an ordinary edit, so Undo reverses it.

## Undo instead of "are you sure?"

Every change to the pattern, including opening another preset, goes into the undo history, up to 100 steps.

- One drag, one slider movement or one run of typing in the name is a single undo step.
- So Studio does not ask "discard your changes?" when you open something else. It says Undo will bring them back.
- Only deleting a saved pattern, or replacing a different saved pattern with the same name, still asks. Those change the browser's saved library, which undo does not cover.

## Presets

There are twelve presets in four groups: Taps, Status, Mechanisms and Rhythms. Drivers feel "how many and how long" much more reliably than "how strong", so no two presets share a rhythm. A test enforces this.

Opening a preset gives you a copy to change. The preset itself never changes, and Studio says "the preset itself is unchanged" once you edit it.

## Overall intensity and speed

These scale every step on export and playback. The timeline keeps showing the steps as they are, so dragging always edits real step values. When either control is not at 100% and 1×, Studio shows the exported length and the playhead follows the scaled timing.

## Preview

Play always animates the playhead and highlights the playing step in the accent colour. The status line reports what the browser actually offers:

- "Screen only" with the reason, or
- "Screen and controller" with the controller's name.

Nothing is guessed or simulated.

Playback stops when you press Stop or Space, edit anything, hide the tab or leave the page. Stopping sends the browser's reset to the controller straight away.

## Export

**Copy Java** is the largest button on the page. Under it are the file name, the folder it belongs in, and the one line that plays it. The generated file is folded away until asked for, so beginners are not met with code. JSON can be copied, downloaded, imported, or saved in the browser.

## Known usability problems

- **Not tested with people.** The 30-second goal was checked by scripted clicks: New pattern, add a pause, add a pulse, drag a strength, rename, then Copy Java. That is seven actions. It still needs testing with a real beginner.
- **Narrow steps are hard to grab.** A 20 ms step in a long pattern can be a few pixels wide. Select it with the arrow keys and type values instead.
- **Drag limits:** a step cannot be dragged past the right edge of the timeline in one go. Release and drag again. With 50 or 100 ms snapping, dragging cannot make a step shorter than the snap size. Turn snapping off or type the value.
- **Keyboard and separate motors:** in separate-motor view, ↑ ↓ change both motors. Single motors are changed with the typed fields.
- **Sliders and the timeline:** the timeline does not draw the effect of the overall intensity slider. It shows the exported length, not the scaled heights.
- **Phones:** Export is at the bottom of the page. Touch dragging was only checked in a desktop browser at phone width.
- **Unsaved work:** it is lost on reload. The browser warns before leaving a page with edits. Undo history is not saved.

## Hardware limits to remember

- **Not felt yet.** None of this has been tested on a physical controller, Driver Station or robot. Preset feel is a hypothesis.
- **Short steps:** rumble motors take time to spin up and down, so very short steps, roughly under 50 ms, may blur or not be felt. The heavy motor (motor 1) is likely slower than the light one.
- **Controllers differ.** The SDK sample notes that some controllers only respond to motor 1, at full power. The Logitech F310 has no rumble at all.
- **Browser preview is not the robot.** Chromium browsers play at most 5 seconds per effect, so Studio splits longer steps. Firefox and some others cannot rumble at all. Browser timing and motor response may differ from the Driver Station path.
