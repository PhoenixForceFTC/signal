# Architecture

For anyone changing Studio or SIGNAL Core.

## The parts

```
Studio  --writes-->  pattern JSON (/spec)  --read by-->  Core
   |
   +--exports-->  a .java file that needs only the FTC SDK
   +--exports-->  a .java file with a Core Pattern
```

Studio builds four static pages, with no server:

| Page | File | Code |
| --- | --- | --- |
| Homepage | `studio/index.html` | `src/site/HomePage.tsx` |
| Start, the first-visit set-up | `studio/start/index.html` | `src/site/StartPage.tsx`, `src/site/moments.ts` |
| Studio | `studio/studio/index.html` | `src/App.tsx` and the rest |
| SIGNAL Lab | `studio/lab.html` | `src/lab/` |

The homepage and Start hand a choice to Studio in its address, such as `studio/?pattern=object-acquired&export=core`. `src/domain/handoff.ts` writes and reads it (only preset names and the two export targets; anything else is ignored), and Studio removes it from the address once read. The public pages load `src/site/site.css` on top of `styles.css`; Studio never loads it.

SIGNAL Lab (`studio/lab.html`, `studio/src/lab/`) is a separate page for research and diagnostics: perception tests and local analysis. It reuses Studio's preview engine and the vocabulary, but nothing in the editor imports it, and it adds nothing to Core. See [research/lab.md](research/lab.md).

The pattern specification in `/spec` is the contract between Studio and Core. Shared fixtures, expected results and preset files there are checked by both test suites. The FTC SDK export does not need Core, so teams can use Studio alone.

## Studio

| Location in `studio/src` | Job |
| --- | --- |
| `domain/` | Pattern rules as plain functions. No React, no browser APIs |
| `components/` | What you see. No pattern rules |
| `App.tsx` | Holds the state and connects the two |
| `storage.ts` | Saved patterns in local storage |
| `preview/` | Optional preview on a controller, phone, speakers or screen. See [preview.md](preview.md) |
| `spatial/` | Optional spatial view: a simulated controller showing each motor over time, in 3D (lazy-loaded) or 2D. See [spatial-view.md](spatial-view.md) |
| `learn/` | SIGNAL Learn, the optional guided first pattern: lesson rules in `lessons.ts`, the coach (lazy-loaded) in `Coach.tsx`. See [learn.md](learn.md) |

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

## SIGNAL Core

Java 8 source in `core/src/main/java/org/labs10100/signal`. Teams copy the folder into TeamCode (see [installation](core/installation.md)).

| Responsibility | Class | Depends on the FTC SDK |
| --- | --- | --- |
| Immutable pattern model | `Pattern`, `Pattern.Step`, `Pattern.Builder` | No |
| Validation | `PatternRules`, `PatternException` | No |
| Reading pattern files | `PatternJson`, with `Json`, a small strict JSON reader | No |
| Built-in presets | `Patterns` | No |
| Event registry and edge detection | `SignalCore`, `Event`, `Trigger` | No |
| Feedback scheduling | `FeedbackScheduler`, `Priority` | No |
| Hardware abstraction | `HapticOutput`, `Clock` | No |
| Diagnostic logging | `SignalLog` | No |
| FTC hardware adapter | `ftc.GamepadOutput` | Yes |
| FTC integration | `ftc.Signal` | Yes |

Only the `ftc` package imports the SDK, so everything else is tested on any computer with a fake clock and fake gamepads. `./gradlew compileFtc` compiles the `ftc` package and `/examples` against the real SDK.

A loop goes: `when()` turns each condition into an event if it changed; the event is offered to the scheduler of each gamepad it plays on; `update()` lets each scheduler end, drop or start feedback, and starting calls `HapticOutput.play`, which calls `Gamepad.runRumbleEffect`.

### Core decisions

**One small interface for hardware.** `HapticOutput` has `play` and `stop`. It keeps the SDK out of the scheduling logic, and is the place to add other outputs later, such as LEDs.

**Feedback only starts in `update()`.** `when()` and `trigger()` only ask. So a whole loop's events are compared by priority before anything is sent, and at most one effect goes to each gamepad per loop. The SDK would drop all but the last anyway: each gamepad has a one-item outgoing queue.

**The first value of a condition is a starting point.** Otherwise a robot that starts with a game piece, or with a ready shooter, would buzz at the start of every match.

**Equal priorities do not interrupt.** Cutting off a pattern halfway makes it unrecognisable, and two events of the same importance have no reason to prefer the newer. The newer one waits.

**Late feedback is dropped.** A request that waits more than 500 ms (adjustable) is dropped. A buzz for something that happened a second ago is worse than none: the driver would link it to the wrong moment.

**Bounded waiting.** At most 8 requests wait per gamepad, so a bug that triggers every loop cannot grow memory during a match.

**Time from `System.nanoTime()`, through `Clock`.** It is monotonic, unlike the wall clock, and tests replace it.

**Setup throws; the loop never does.** Mistakes in init (`register`, `event`, the setters) throw, so they show up the first time the OpMode initializes. Methods called in the loop (`when`, `trigger`, `update`, `playing`, `waiting`, `status`) never throw: an exception there stops the OpMode, and a typo in a branch that only runs mid-match would leave the robot dead for the rest of it. Their mistakes are recorded once each in `problems()`, shown by `status()`, and written to the Robot Controller log. Errors thrown by an output or a log are caught the same way. `register()` returns the `Event`, and passing it to `when(Event, ...)` lets the compiler catch typos that names cannot.

**One `when()` per event per loop.** A second call before `update()` is reported and ignored. Teams checking two sensors for one event would otherwise alternate true and false every loop and fire the event each time its pattern ended.

**`trigger()` in back-to-back loops counts once.** `if (holding) signal.trigger(...)` would otherwise replay every time the pattern ended. Two real, separate events one loop apart are not worth telling apart: the second would be a duplicate of the first anyway.

**A gap between patterns.** Patterns that run straight into each other feel like one pattern the driver has never learned, and the SDK's one-item queue may cut the end of the first if it reaches the controller late. Core waits 100 ms (adjustable) after a pattern before starting the next. A higher priority than the last pattern skips the gap, as it could have interrupted. 100 ms is a guess until it is tried on controllers.

**A hand-written JSON reader.** It is about 300 lines, adds no dependency, and reads exactly as JavaScript's `JSON.parse` does, which is what Studio uses: every number is a double, a repeated key keeps its last value. Validation messages are word for word Studio's, and `/spec/v1/fixtures/expected.json` checks both.

**Copying source, not a package.** For a developer preview, copying a folder needs no Gradle change, no repository and no internet. The cost is manual updates.

### From the FTC SDK source

Read from RobotCore 12.0.0:

- `runRumbleEffect` returns immediately and replaces whatever is playing.
- Each gamepad has a one-item outgoing queue. A newer effect evicts one that has not been sent.
- The SDK wraps the effect in a new object on each call but shares its list of steps. Core never changes a built effect, so it builds each one once and reuses it.
- `stopRumble()` sends a zero-power continuous effect.
- `isRumbling()` is a time-based guess. The controller does not report back.
- `gamepad1` and `gamepad2` are set just before `init()` and `runOpMode()`, and the same objects are kept for the whole OpMode: new controller data is copied into them. Holding the reference is safe.
- The SDK does not stop rumble when an OpMode ends. `Gamepad.reset()` clears input data only.
- An iterative OpMode's `stop()` is not called if `init()`, `start()` or `loop()` throws: there is no `finally` around them. A `LinearOpMode` can use its own `finally`.
- Every SIGNAL effect is finite, at most 64 steps of 10 seconds, and the presets are at most 1.4 seconds. So if cleanup is skipped, the current pattern still ends by itself.
- Anything else that rumbles the same gamepad, including a team's own `gamepad1.rumble(...)` or a second `Signal`, replaces SIGNAL's effect in the one-item queue. SIGNAL cannot see this, so its priority rules only hold among its own events.

### Open questions

- Whether Core should offer a Maven package once the API is stable.
- Whether teams want falling-edge and change triggers, or whether rising edges are enough.
- What a sensible default cooldown is, once drivers have used it.

## What still needs a physical test

- Whether rumble stops cleanly after the last step on each supported controller.
- The shortest pulse and pause a driver can feel. Very short steps may blur together.
- Whether low power, around 10% to 30%, can be felt at all.
- How close browser playback is to playback through the Driver Station.
- SIGNAL Core on a Control Hub: that patterns play, that interruptions and shutdown stop rumble at once, and what it adds to loop time.
- Whether the presets can be told apart during a real match.

Record the controller model, SDK version and connection type with each result.
