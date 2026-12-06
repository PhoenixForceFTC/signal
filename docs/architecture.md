# Architecture

For anyone changing Studio, and for the developer who will write SIGNAL Core.

## The parts

```
Studio  --writes-->  pattern JSON (/spec)  --read by-->  Core (future)
   |
   +--exports-->  one .java file that needs only the FTC SDK
```

The JSON format is the only contract between Studio and Core. Exported Java does not need Core, so teams can use Studio today.

## Studio

| Location in `studio/src` | Job |
| --- | --- |
| `domain/` | Pattern rules as plain functions. No React, no browser APIs |
| `components/` | What you see. No pattern rules |
| `App.tsx` | Holds the state and connects the two |
| `storage.ts` | Saved patterns in local storage |
| `preview/` | Optional preview on a controller, phone, speakers or screen. See [preview.md](preview.md) |

Inside `domain/`:

| File | Job |
| --- | --- |
| `pattern.ts` | Validates and serializes |
| `transform.ts` | Edits steps and applies overall intensity and speed |
| `history.ts` | Undo and redo |
| `timeline.ts` | Timeline maths: step positions, snapping, drag-to-value conversion, where a dragged step lands |
| `java.ts` | Java export |
| `playback.ts` | Converts patterns for preview: controller effects, vibration lists, tones |
| `presets.ts` | The preset library |

How the editor behaves, and why, is in [interaction-design.md](interaction-design.md).

## Decisions

**Overall intensity and speed are not in the file.** Studio multiplies them into the steps on export and save. Core then has one simple thing to play. The cost is that reopening a saved pattern shows the sliders back at 100% and 1×.

**Intensity only goes down, from 100% to 10%.** Going above 100% would clip strong pulses and flatten the pattern.

**Slowing a step past 10 seconds is an error, not a clamp.** Clamping would silently change the rhythm.

**Hand-written validation.** The format is small, and plain code gives clearer messages than a library. Tests run the same fixtures and edge cases through the JSON Schema, using Ajv as a development-only dependency, so the two cannot drift apart.

**Export is a whole class, not a snippet.** There is nothing to paste in the wrong place. Names and descriptions are escaped because Java reads `\u` sequences even inside comments. The `Rumble` suffix keeps class names clear of Java keywords and of `Gamepad`.

**Preview outputs are adapters behind one engine.** The engine owns timing and cancellation, and each output only translates a pattern for one browser API. This costs a few small files, but stopping, overlap and page-hidden handling are written and tested once, and a native companion can be added as one more adapter. See [preview.md](preview.md).

**Studio cannot know whether anything was felt.** Browser APIs report at most that a request was accepted, so Studio asks the user and keeps the answer separate from what the browser said.

**No workspace tooling.** Studio is the only JavaScript package, so the root needs no `package.json`.

## Notes for SIGNAL Core

Read from the RobotCore 12.0.0 source (`com.qualcomm.robotcore.hardware.Gamepad`):

- `runRumbleEffect` returns immediately and replaces whatever is playing.
- Each gamepad has a one-item outgoing queue. A newer effect evicts one that has not been sent.
- The SDK copies the effect on each call, so one static `RumbleEffect` can be used on both gamepads.
- `isRumbling()` is a time-based guess. The controller does not report back.

What that suggests for Core:

1. **Never block.** No `sleep` and no waiting on `isRumbling()` in the robot loop.
2. **Trigger on changes.** Calling `runRumbleEffect` every loop keeps restarting the effect.
3. **Decide priorities.** The SDK lets the newest effect win. An endgame warning should probably beat a minor confirmation, and that is the main thing Core can add.
4. **Load patterns during init,** not in the loop. Fail with a clear message that names the file.
5. **Use the shared fixtures** in `/spec/v1/fixtures` as the first tests.
6. **Target Java 8,** which is what the SDK's `build.common.gradle` sets.
7. **Do not depend on any team's robot code.**

Open questions for Core: where pattern files live on the Robot Controller, and whether Core needs JSON at all or can work from exported Java.

## What still needs a physical test

- Whether rumble stops cleanly after the last step on each supported controller.
- The shortest pulse and pause a driver can feel. Very short steps may blur together.
- Whether low power, around 10% to 30%, can be felt at all.
- How close browser playback is to playback through the Driver Station.
- Whether the presets can be told apart during a real match.

Record the controller model, SDK version and connection type with each result.
