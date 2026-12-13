# Technical readiness audit for hardware testing

**Date:** 2026-12-13 · **Scope:** the whole repository at the start of Phase 005 · **Result:** ready for a first, supervised bench test on a Control Hub with no moving mechanisms. **Not** ready for competition use: nothing has been run on physical hardware yet.

This audit asked one question: what would stop a team from testing SIGNAL safely and reliably on real FTC hardware? It reviewed every subsystem, ran every automated check, and fixed the gaps that blocked hardware testing before anything new was built.

## How things are labelled

| Level | Meaning |
| --- | --- |
| **Software-tested** | Automated tests pass on a computer, with fake clocks and fake gamepads |
| **SDK-compiled** | Compiles against FTC SDK RobotCore 12.0.0 from Maven Central (Android API 30). Says nothing about runtime behaviour |
| **Read from SDK source** | Behaviour inferred by reading the RobotCore 12.0.0 source jar, not observed |
| **Simulated** | Exercised in a browser with fake or non-haptic outputs |
| **Physically verified** | A person ran it on real hardware and recorded the result. **Nothing is at this level yet** |

## Automated checks at the start of the phase

| Check | Result |
| --- | --- |
| Studio `npm test` | 196 tests passed |
| Studio `npm run lint` | Clean |
| Studio `npm run build` (includes `tsc --noEmit`) | Built |
| Core `./gradlew check -PrequireFtc` | 56 tests passed; `compileFtc` compiled the FTC adapter and all examples against RobotCore 12.0.0 |

No test was flaky across repeated runs. No test was weakened in this phase. One Core test, `logsEveryDecision`, was extended to expect the new "queued" log line (see below).

**Tooling note:** the development Mac had no system Java. Gradle was run with the JDK bundled in Android Studio (`JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"`). CI uses Temurin 21 and is unaffected.

## Subsystems

| Subsystem | Status | Notes |
| --- | --- | --- |
| Studio pattern editor | Software-tested; checked in a browser | Unchanged this phase apart from one link to Lab and the new vocabulary group in the picker |
| Pattern specification v1 | Software-tested in both languages | Shared fixtures give identical results and identical error messages in TypeScript and Java. Vocabulary files added under `spec/v1/vocabulary`; no format change |
| Preview adapters (controller, vibration, sound, screen) | Simulated | Never driven a physical controller through the browser. Browser playback is not the same path as the Driver Station and must not be treated as a stand-in for it |
| Java runtime (`SignalCore`) | Software-tested | Edge detection, priorities, cooldowns, staleness, gap, duplicates, two-gamepad isolation, cancel, reset, shutdown, contained errors |
| Event detection | Software-tested | Rising, falling, change; first value is a baseline; one `when()` per event per loop enforced |
| Priority scheduling | Software-tested | Higher interrupts lower; equal never interrupts; waiting list bounded at 8; stale requests dropped after 500 ms |
| Cooldowns | Software-tested | Counted from the last *start*, per event and per gamepad |
| FTC hardware adapter (`Signal`, `GamepadOutput`) | SDK-compiled; read from SDK source | Uses only `RumbleEffect.Builder.addStep`, `build`, `runRumbleEffect`, `stopRumble`. Never run on a Control Hub |
| Installation workflow | Documented only | Copying the source folder into TeamCode has not been tried in a real FTC project by someone outside the team |
| Studio-to-Core compatibility | Software-tested | Core compiles Studio's Core export and compares it with the JSON fixture; presets and vocabulary checked against the same files from both sides |

## Blockers found, and what was done

The scheduling logic itself showed no defects. The blockers were in **observability**: there was no way to see, on a real robot, what SIGNAL decided and why, and no way to tell software dispatch from physical vibration.

| # | Blocker | Fix |
| --- | --- | --- |
| 1 | No hardware test harness covering channels, intensities, timing, priorities, cooldowns, both gamepads, cancellation, disconnection and shutdown | [`examples/core/SignalHardwareValidationOpMode.java`](../../examples/core/SignalHardwareValidationOpMode.java). Moves nothing. SDK-compiled |
| 2 | Accepted requests were invisible: the log showed starts and drops but not requests that went into the waiting list, so a tester could not see a request that later expired | The scheduler now logs `Gamepad 1: queued "x" (PRIORITY).` when a request is accepted. Behaviour is unchanged; only a log line was added |
| 3 | No bounded way to show recent decisions on telemetry. A plain list would grow without limit in a long session | New `RecentLog`: keeps a fixed number of timestamped lines. Tested with 100 000 lines |
| 4 | Controller disconnection behaviour was unknown and unobservable | From the SDK 12.0.0 source: when the Driver Station loses a gamepad it sends a synthetic gamepad, and the Robot Controller marks it `Gamepad.ID_UNASSOCIATED`. The harness shows and logs this per gamepad. **What happens to a rumble sent while disconnected, or after reconnecting, is not known and must be observed** (checklist section G) |
| 5 | No written procedure separating "SIGNAL sent it" from "a person felt it" | [Hardware validation checklist](hardware-validation-checklist.md) and [report template](hardware-validation-report.md) |

## Risks that remain (not blockers for a bench test)

- **Transmission delay.** From the SDK source, effects are queued and sent to the Driver Station on a periodic event-loop pass; `isRumbling()` adds about 50 ms plus a batching interval to its estimate. SIGNAL's own "playing" status assumes the pattern starts the moment it is sent. Physical onset is later by an unknown amount.
- **One-item SDK queue.** An effect replaced before the SDK sends it is never played. That is intended for interruptions, but SIGNAL's status will still say the first pattern started. The 100 ms gap keeps normal sequences apart; whether it is long enough is untested.
- **Other code rumbling the same gamepad** replaces SIGNAL's effect silently. SIGNAL cannot detect this.
- **Default timings are guesses:** 100 ms gap, 500 ms maximum delay, the vocabulary's step lengths.
- **Controllers differ.** The SDK sample notes the Etpark controller may respond only to `rumble1`, at full power. Intensity and channel results must be recorded per controller model.
- **Iterative OpModes** skip `stop()` if `loop()` throws; a pattern then ends on its own within its length (at most 10 s per step for custom patterns, 1.4 s for presets and vocabulary).

## Research separation

- SIGNAL Lab is a separate page (`studio/lab.html`). A test checks that no Studio editor file imports Lab code.
- Lab adds nothing to SIGNAL Core. `RecentLog` and `Vocabulary` are general runtime features, not research code.
- The DAISY example lives in `examples/daisy` and is not part of Core or any robot codebase.

## Verdict

Proceed to a supervised bench test with the validation OpMode, following the checklist. Do not put SIGNAL in a competition OpMode until the checklist has been completed on the team's own controllers, and the results recorded.
