# SIGNAL Core

**Developer preview 0.1.** A small Java library for FTC robots that plays the right rumble pattern on the driver's gamepad when something happens on the robot.

SIGNAL Studio decides what feedback feels like. SIGNAL Core decides when and why it plays.

```java
Signal signal = new Signal(gamepad1);
Event acquired = signal.register("acquired", Patterns.DOUBLE_TAP);
Event jammed = signal.register("jammed", Patterns.MECHANISM_JAMMED).priority(Priority.HIGH);

waitForStart();
try {
    while (opModeIsActive()) {
        signal.when(acquired, intake.hasGamePiece()); // plays once, when it becomes true
        signal.when(jammed, intake.isJammed());
        signal.update();                              // once per loop, never blocks
    }
} finally {
    signal.shutdown();
}
```

What it does for you:

- **Plays on the change, not every loop.** A condition that stays true plays once.
- **Priorities.** A warning interrupts a confirmation. A confirmation never interrupts a warning.
- **No late feedback.** Feedback that cannot play within half a second is dropped, so a driver never feels a buzz for something that happened seconds ago.
- **Cooldowns, duplicate suppression, two gamepads, cancel and reset.**
- **Never blocks or crashes the robot loop.** No `sleep`, no waiting, no threads. A mistake such as a misspelled event name is reported in `status()` and the log, instead of stopping the OpMode mid-match.
- **Patterns stay readable.** A short gap separates one pattern from the next, so two do not blur into one.
- **Uses Studio's patterns** as exported Java classes or `.signal.json` files, plus the same twelve presets built in.

You do not need Core to use Studio: Studio can still export plain FTC SDK code.

## Documentation

| Guide | For |
| --- | --- |
| [Installation](../docs/core/installation.md) | Adding Core to a TeamCode project |
| [API reference](../docs/core/api.md) | Every class and method, and exactly how events and priorities behave |
| [Studio to Core](../docs/core/studio-to-core.md) | Using patterns designed in Studio |
| [Troubleshooting](../docs/core/troubleshooting.md) | Nothing rumbles, plays twice, or plays too late |
| [Architecture](../docs/architecture.md#signal-core) | How Core is built, and why |
| [Demo OpMode](../examples/core/SignalDemoOpMode.java) | Trying it with only a gamepad |
| [Hardware validation OpMode](../examples/core/SignalHardwareValidationOpMode.java) and [checklist](../docs/research/hardware-validation-checklist.md) | Testing Core on real controllers, step by step |
| [Tactile vocabulary](../docs/research/tactile-vocabulary.md) | `Vocabulary`: six FTC robot-state patterns |

## What has been checked

| Level | What |
| --- | --- |
| **Software-tested** | 78 JUnit tests: pattern parsing and validation (with Studio's shared fixtures and error messages), presets, edge detection, cooldowns, priorities, equal-priority order, the gap between patterns, duplicates, out-of-date feedback, two-gamepad isolation, cancel, reset, shutdown, logging, the bounded `RecentLog`, the tactile vocabulary, mistakes reported instead of thrown, errors from outputs and logs contained, the Java Studio exports, and the DAISY integration example. All use a fake clock and fake gamepads |
| **SDK-compiled** | The FTC adapter (`ftc` package), the demo and hardware validation OpModes, the DAISY example and the earlier examples compile against FTC SDK RobotCore **12.0.0** from Maven Central, with Android API 30. Not compiled against any other SDK version |
| **Measured on a computer only** | About 0.2 µs per loop for 12 events on 2 gamepads, on a Mac. This says nothing reliable about a Control Hub |
| **Not tested** | Anything on a Control Hub, Driver Station or physical gamepad. Nobody has felt SIGNAL Core's output yet. The [hardware validation checklist](../docs/research/hardware-validation-checklist.md) is the procedure for doing so |

## Working on Core

You need JDK 17 or newer to run Gradle. The library itself compiles to Java 8, like TeamCode.

```bash
cd core
```

```bash
./gradlew test
```

```bash
./gradlew check
```

`check` runs the tests and then `compileFtc`, which compiles the `ftc` package and every file in `/examples` against the real FTC SDK. It needs an Android SDK (found through `ANDROID_HOME`, `ANDROID_SDK_ROOT`, or Android Studio's default location) and downloads RobotCore from Maven Central on first use. Without an Android SDK it is skipped with a warning; add `-PrequireFtc` to make that an error, as CI does. `-PftcSdkVersion=11.0.0` compiles against another SDK version.

| Folder | Contents |
| --- | --- |
| `src/main/java/org/labs10100/signal` | The library. Plain Java, no FTC dependency |
| `src/main/java/org/labs10100/signal/ftc` | The FTC adapter: `Signal` and `GamepadOutput` |
| `src/test/java` | JUnit tests, with a fake clock and fake gamepads |

The package name `org.labs10100.signal` may change before version 1.0.
