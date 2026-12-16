# SIGNAL Core API reference

Version 0.1 (developer preview). Package `org.labs10100.signal`, and `org.labs10100.signal.ftc` for the FTC parts.

## `Signal` (ftc)

The class OpModes use. Everything except the constructors is inherited from `SignalCore`.

| Method | What it does |
| --- | --- |
| `new Signal(gamepad1)` | Feedback on one gamepad |
| `new Signal(gamepad1, gamepad2)` | Feedback on two. They are numbered 1 and 2 in this order |
| `Signal.robotLog()` | A `SignalLog` that writes each decision to the Robot Controller log, tagged `SIGNAL` |

Create it in `init()` or `runOpMode()`. The SDK sets `gamepad1` and `gamepad2` just before those run, so they are still null where fields are declared.

## `SignalCore`

All methods return at once. None sleeps, waits or starts a thread. Call them from the OpMode's own thread.

**Setup throws, the loop never does.** The methods for init throw `IllegalArgumentException` on a mistake, so it shows up the first time the OpMode initializes. The methods for the loop never throw, because an exception there stops the OpMode mid-match. Their mistakes are listed in `problems()`, shown by `status()`, and written to the Robot Controller log as warnings tagged `SIGNAL`.

### Setting up, in init

| Method | What it does |
| --- | --- |
| `Event register(String name, Pattern pattern)` | Names an event and its pattern. Returns the `Event`, to configure and to pass to `when()`. Throws if the name is empty or already used |
| `setMaxDelayMs(long ms)` | How long feedback may wait for its turn before it is dropped as out of date. Default 500 |
| `setGapMs(long ms)` | Quiet time after a pattern before the next one starts. Default 100; 0 for none |
| `setLog(SignalLog log)` | Receive one line per decision, or `null` for none (the default). Lines say when an event is queued, starts, interrupts another, or is dropped and why. `RecentLog` keeps the latest few for telemetry |

### Every loop

| Method | What it does |
| --- | --- |
| `when(Event event, boolean condition)` | Passes the condition's current value. Fires the event when the value changes as the event's trigger says. Call it once per event per loop |
| `trigger(Event event)` | Fires the event now, with no condition. For things that already happen once, like a state machine entering a state. Calls in back-to-back loops count as one |
| `when(String name, ...)`, `trigger(String name)` | The same, by name |
| `update()` | Starts, ends and drops feedback. Call once per loop, after `when()` and `trigger()`. Feedback only starts here |

**Prefer the `Event`.** Keep what `register()` returns and pass it to `when()`. The compiler then catches a misspelled event. A misspelled name compiles, and is only reported as a problem when that line runs:

```java
Event acquired = signal.register("acquired", Patterns.DOUBLE_TAP); // init
signal.when(acquired, intake.hasGamePiece());                      // loop
```

### Stopping

| Method | Playback | Waiting feedback | Cooldowns | Condition history | Later calls |
| --- | --- | --- | --- | --- | --- |
| `cancel()` | Stopped | Dropped | Kept | Kept | Work |
| `reset()` | Stopped | Dropped | Forgotten | Forgotten | Work |
| `shutdown()` | Stopped, and the gamepads are told to stop even if SIGNAL thinks they are quiet | Dropped | Forgotten | Forgotten | Ignored |

Call `shutdown()` when the OpMode stops: in a `finally` block after the `runOpMode()` loop, or in `stop()`. It is safe to call twice.

The SDK does not stop rumble itself when an OpMode ends, and it skips an iterative OpMode's `stop()` if `init()`, `start()` or `loop()` throws. In that case the pattern that was playing still ends by itself, because every SIGNAL pattern has a fixed length (the presets are at most 1.4 seconds). A `LinearOpMode` with `finally` stops it at once in every case.

### Reading state

| Method | Returns |
| --- | --- |
| `String playing(int gamepad)` | The event playing on gamepad 1 or 2, or null |
| `int waiting(int gamepad)` | How many events are waiting for their turn |
| `String status()` | One line per gamepad for telemetry, such as `Gamepad 1: playing acquired, 1 waiting`, then one line per problem |
| `List<String> problems()` | Mistakes found while running, each listed once, at most 8. Empty when all is well |
| `Event event(String name)` | A registered event |
| `Map<String, Event> events()` | All of them, in registration order |

"Playing" is SIGNAL's own timing, from when it sent the pattern and how long the pattern is. The FTC SDK's `isRumbling()` is also only a time-based guess. Neither the SDK nor SIGNAL can know whether the controller physically vibrated.

## `Event`

Returned by `register()`. The settings can be chained:

```java
signal.register("jammed", Patterns.MECHANISM_JAMMED)
        .priority(Priority.HIGH)
        .cooldownMs(2000)
        .gamepads(1);
```

| Method | Default | Meaning |
| --- | --- | --- |
| `priority(Priority)` | `NORMAL` | `LOW`, `NORMAL`, `HIGH` or `CRITICAL` |
| `cooldownMs(long)` | 0 | Shortest time between two starts of this event. Triggers in between are dropped |
| `on(Trigger)` | `RISING` | `RISING` (false to true), `FALLING` (true to false) or `CHANGE` (either) |
| `gamepads(int...)` | All | Which gamepads play it, by number: `gamepads(2)`, `gamepads(1, 2)` |

## How events behave

**Edge detection.** `when()` compares this loop's value with the last one.

- A condition that stays true does not fire again. It must become false first.
- **The first value is only a starting point.** If a condition is already true the first time `when()` sees it, nothing plays. A robot that starts holding a game piece does not buzz at the start of the match.
- After `reset()`, the next value is a new starting point in the same way.
- If your code skips `when()` for an event in some loops, SIGNAL compares with the last value it saw, however old.
- **Only the first `when()` per event before each `update()` counts.** A second one is reported as a problem and ignored. For two sensors, combine them: `signal.when(acquired, left.has() || right.has())`.

**`trigger()`** fires whatever the event's trigger setting. Calls in back-to-back loops count as one, until a loop passes without a call. So `if (holding) signal.trigger(acquired);` plays once, like `when()`, instead of again each time the pattern ends.

**Scheduling.** Each gamepad has its own scheduler, so a warning on the operator's gamepad never delays feedback on the driver's. For each gamepad, in this order:

1. **Duplicates are dropped.** A request for the event that is already playing or already waiting does nothing.
2. **Cooldowns.** A request within the event's cooldown, counted from its last start, is dropped.
3. **Waiting.** Accepted requests wait, highest priority first, and first come, first served within a priority. At most 8 wait. When full, the lowest-priority, newest request is dropped.
4. **Starting**, in `update()`: if nothing is playing, the first waiting request starts once the **gap** (100 ms by default) after the last pattern has passed. If something is playing, the first waiting request starts only if its priority is **higher**, interrupting it at once. Interrupted feedback does not resume.
5. **The gap** keeps two patterns from running together into one the driver cannot read. A request with a higher priority than the last pattern skips it, as it could have interrupted that pattern.
6. **Out of date.** A request that has waited longer than the maximum delay (500 ms by default) is dropped.

So:

| Situation | Result |
| --- | --- |
| Higher priority arrives while lower plays | Interrupts at once |
| Lower priority arrives while higher plays | Waits. Plays when the higher one ends and the gap has passed, if that is within 500 ms of the request. Otherwise dropped |
| Equal priority arrives while another plays | Same as lower: equal priorities never cut each other off |
| Several events in one loop | Highest priority plays. The rest wait as above |
| A condition passed to `when()` stays true | Plays once |
| `trigger()` is called every loop | Plays once, until a loop without a call |
| Something else rumbles the same gamepad | It replaces SIGNAL's effect. SIGNAL cannot see this, so its rules only hold among its own events. Let SIGNAL do all the rumbling on a gamepad |

At most one effect is sent to each gamepad per `update()`.

## `Pattern`

Immutable and always valid.

```java
Pattern locked = Pattern.builder("Target locked")
        .description("Two crisp pulses.")   // optional
        .step(1.0, 1.0, 120)                // motor1, motor2, milliseconds
        .pause(80)                          // both motors off
        .pulse(0.6, 120)                    // both motors at the same power
        .build();
```

`build()` throws a `PatternException` listing every broken rule: name 1 to 60 characters and not blank, description up to 280, 1 to 64 steps, powers from 0 to 1, durations from 1 to 10000 ms.

Read with `name()`, `description()`, `steps()` (an unmodifiable list of `Pattern.Step`, each with `motor1()`, `motor2()`, `durationMs()`, `isPause()`), and `totalDurationMs()`.

Motor 1 is the FTC SDK's `rumble1`, the large motor. Motor 2 is `rumble2`, the small one.

## `Patterns`

Studio's twelve presets: `SHORT_TAP`, `DOUBLE_TAP`, `TRIPLE_TAP`, `ACTION_COMPLETED`, `ACTION_FAILED`, `ATTENTION_REQUIRED`, `OBJECT_ACQUIRED`, `OBJECT_RELEASED`, `SHOOTER_READY`, `MECHANISM_JAMMED`, `HEARTBEAT`, `ENDGAME`, and `ALL` in that order. A test checks them against `/spec/v1/presets`, which Studio's tests also check.

## `Vocabulary`

The [SIGNAL tactile vocabulary](../research/tactile-vocabulary.md): `ACQUIRED`, `RELEASED`, `READY_TO_SHOOT`, `SHOT_FIRED`, `INTAKE_JAMMED`, `MECHANISM_FAULT`, and `ALL` in that order. Six FTC robot states, each a different rhythm. A test checks them against `/spec/v1/vocabulary`, which Studio's tests also check. Suggested priorities and triggers are in each constant's Javadoc. Not yet validated with drivers.

## `RecentLog`

A `SignalLog` that keeps only the newest lines, each prefixed with the time since it was made (`+1520 ms ...`). Memory use is fixed, so it is safe for a whole match.

| Method | What it does |
| --- | --- |
| `new RecentLog(int capacity)` | Keeps 1 to 1000 lines |
| `lines()` | The kept lines, oldest first. Builds a new list, so not for tight loops |
| `newest()` | The latest line, or null |
| `total()` | Lines logged in all, including those no longer kept |
| `clear()` | Forgets the kept lines |

The times are when SIGNAL decided, on the robot's clock. They are not when the controller vibrated.

## `PatternJson`

| Method | Reads |
| --- | --- |
| `parse(String json)` | JSON text |
| `read(File file)` | A file, such as one copied to the Robot Controller. Refuses files over 1 MB |
| `read(InputStream in, String source)` | A stream as UTF-8, such as an Android asset |

All throw `PatternException`. `problems()` lists each problem in the same words SIGNAL Studio uses, and the message names the file. Read files in init, never in the loop.

## Extending

| Interface | Implement it to |
| --- | --- |
| `HapticOutput` | Play patterns on something other than an FTC gamepad. `play(Pattern)` and `stop()` must return at once |
| `Clock` | Control time in tests. `nanoTime()` must never go backwards |
| `SignalLog` | Send decisions somewhere, such as telemetry or a file |

`new SignalCore(clock, outputs...)` builds the same engine without the FTC SDK. The tests use it with a fake clock and fake gamepads.

## Changes from the original design sketch

The Phase 004 brief sketched this API. What changed, and why:

| Sketch | Core 0.1 | Why |
| --- | --- | --- |
| `Patterns.SUCCESS` | `Patterns.ACTION_COMPLETED` | Core's presets have the same names as Studio's |
| `signal.update()` alone | `update()` plus `shutdown()` when the OpMode stops | Rumble must stop cleanly at the end |
| Settings on `register()` | Chained on the returned `Event` | Keeps `register()` short for the common case |
| `import ...Signal` | `org.labs10100.signal.ftc.Signal` | The FTC-dependent class is kept apart from the testable core |
| `signal.when("acquired", ...)` | Also `signal.when(acquired, ...)` with the `Event` from `register()` | The compiler catches a misspelled event; a misspelled name is only found when its line runs |
