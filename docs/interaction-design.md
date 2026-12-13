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
| Strength | Drag the bar up or down, or its top edge | ↑ ↓ 5% (Shift: 1%) | Strength field |
| Duration | Drag the right edge | ] [ by the snap size (Shift: 1 ms) | Duration field |
| Order | Drag the bar or its duration label sideways | Alt ← → | Earlier, Later |
| Duplicate | — | Ctrl/⌘ D | Duplicate |
| Delete | — | Delete or Backspace | Delete |
| Undo, redo | — | Ctrl/⌘ Z, Ctrl/⌘ Shift Z, Ctrl Y | Undo, Redo |
| Play or stop | — | Space | Play |

- **Dragging a bar** picks a direction after 5 px. Sideways moves the step, and a dark line shows where it will land. It moves only on release, so one drag is one undo step. Up or down changes strength relative to where the press started, so grabbing the middle of a bar does not make it jump. A press that does not move only selects. The duration label strip only moves steps, never changes strength.
- **The selected step shows its strength** as a number on the bar, so a drag has exact feedback without looking away.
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

Opening a preset gives you a copy to change. The preset itself never changes, and Studio says "the preset itself is unchanged" once you edit it. **Revert** next to that note puts back the pattern as it was opened, and resets Intensity and Speed. It is an ordinary edit, so Undo brings the changes back.

## Overall intensity and speed

These scale every step on export and playback. The steps keep their own values, so dragging always edits real step values. What the sliders change is still drawn:

- **Intensity:** the part of each bar that will be cut on export is drawn flat grey, so the dark part is what plays. Flat grey, not hatched, so it cannot be mistaken for a pause.
- **Speed:** the footer shows the exported length, and the playhead follows the scaled timing.
- **The selected step** shows its exported strength and duration under its title.

## Preview

Play always animates the playhead and highlights the playing step in the accent colour. Beside Play, **Preview on** picks where else it plays: Auto, Controller, Phone vibration, Sound or Screen only. Each option says in one line what it keeps and what it loses, because a phone cannot show strength and a speaker cannot be felt.

- **Auto** uses a controller with rumble if one is connected, then phone vibration on touch devices, then the screen. It never picks Sound.
- **Unavailable outputs** stay in the menu with a short reason ("none found", "not supported"). Picking one says Play will use the screen, and why.
- **Four facts** are listed for the chosen output: whether the browser has the API, what hardware it reports, what the browser said about playback, and whether you felt it. Studio asks "Did you feel it?" after a controller or vibration preview, because no browser can tell.

Nothing is guessed or simulated. Playback stops when you press Stop or Space, edit anything, change the output, hide the tab or leave the page. A controller that disconnects stops rumbling, and the screen carries on. The details are in [preview.md](preview.md).

## Export

Above Copy Java, **FTC SDK only** and **SIGNAL Core** choose what the Java is for. FTC SDK only is the default and needs nothing installed. SIGNAL Core exports a `Pattern` class and shows the lines that register and watch it. The instructions change with the choice, so each shows only what that path needs.

**Copy Java** is the largest button on the page. On phones, where Export is far down the page, Play and Copy Java also sit in a bar pinned to the bottom of the screen. Under it are the file name, the folder it belongs in, and the one line that plays it. The generated file is folded away until asked for, so beginners are not met with code. JSON can be copied, downloaded, imported, or saved in the browser.

## Known usability problems

- **Not tested with people.** The 30-second goal was checked by scripted clicks: New pattern, add a pause, add a pulse, drag a strength, rename, then Copy Java. That is seven actions. It still needs testing with a real beginner.
- **Two drags on one bar.** Sideways moves and vertical changes strength. A diagonal drag goes to whichever direction was larger in the first 5 px. This is easy to undo, but it is still untested with beginners.
- **Moving by drag needs room.** Dropping a step happens at the middle of each neighbour, so a long step must be dragged further to swap with it.
- **Narrow steps are hard to grab.** A 20 ms step in a long pattern can be a few pixels wide. Select it with the arrow keys and type values instead.
- **Drag limits:** a step cannot be dragged past the right edge of the timeline in one go. Release and drag again. With 50 or 100 ms snapping, dragging cannot make a step shorter than the snap size. Turn snapping off or type the value.
- **Keyboard and separate motors:** in separate-motor view, ↑ ↓ change both motors. Single motors are changed with the typed fields.
- **Phones:** touch dragging was not tested on a real touch screen. Bars allow vertical page scrolling (`touch-action: pan-y`), so on touch, sideways drags move steps but up-and-down drags on a bar scroll the page. Use the top-edge handle or the Strength field for strength.
- **Unsaved work:** it is lost on reload. The browser warns before leaving a page with edits. Undo history is not saved.

## Hardware limits to remember

- **Not felt yet.** None of this has been tested on a physical controller, Driver Station or robot. Preset feel is a hypothesis.
- **Short steps:** rumble motors take time to spin up and down, so very short steps, roughly under 50 ms, may blur or not be felt. The heavy motor (motor 1) is likely slower than the light one.
- **Controllers differ.** The SDK sample notes that some controllers only respond to motor 1, at full power. The Logitech F310 has no rumble at all.
- **Browser preview is not the robot.** Chromium browsers play at most 5 seconds per effect, so Studio splits longer steps. Firefox and some others cannot rumble at all. Browser timing and motor response may differ from the Driver Station path.
- **Phones are not controllers.** Phone vibration is on or off, with one motor. Safari, and so every iPhone browser, has no vibration API.
