# DAISY integration example

An **example**, not competition code: how Phoenix Force's DAISY robot could use SIGNAL Core and the [tactile vocabulary](../../docs/research/tactile-vocabulary.md). It has not been connected to DAISY's code or run on DAISY.

| File | What it is |
| --- | --- |
| `DaisyRobotState.java` | **Placeholder interface.** None of its methods exist in DAISY. A DAISY programmer implements it by returning values DAISY already computes each loop |
| `DaisyFeedback.java` | The adapter: watches the state and plays feedback. Depends only on SIGNAL Core, so it is tested on a computer |
| `DaisyFeedbackDemoOpMode.java` | Tries the adapter with no mechanisms: gamepad 2's buttons pretend to be the robot's state |

## Events

| DAISY state (placeholder) | Fires on | Pattern | Priority | Cooldown | Default gamepads |
| --- | --- | --- | --- | --- | --- |
| `holdingArtifact()` | false → true | Acquired (dot dot) | NORMAL | 500 ms | 1 |
| `holdingArtifact()` true → false while `shooterFiring()` is false | that change | Released (dash) | NORMAL | 500 ms | 1 |
| `shooterReady()` | false → true | Ready to shoot (dot dash) | NORMAL | 1000 ms | 2 |
| `shotsCompleted()` | each increase | Shot fired (dot) | LOW | none | 2 |
| `intakeJammed()` | false → true | Intake jammed | HIGH | 3000 ms | 1 and 2 |
| `mechanismFault()` | false → true | Mechanism fault (dash dash dash) | CRITICAL | 5000 ms | 1 and 2 |

Gamepad targets, cooldowns and the global on/off switch are fields of `DaisyFeedback.Config`. The defaults assume the driver is on gamepad 1 and the operator, who shoots, on gamepad 2; change them to match how DAISY is driven.

## Guarantees, and how they are tested

| Requirement | How | Test in `core/src/test/.../DaisyFeedbackTest.java` |
| --- | --- | --- |
| Global enable/disable | `Config.enabled`, and `setEnabled()` while running | `turnedOffInConfigItNeverRumbles`, `turningOffAtRunTimeSilencesAndTurningOnStartsAfresh` |
| Independent controller targeting | Per-event gamepad lists; gamepads that do not exist are skipped | `acquiredPlaysOnceOnTheDriversGamepad`, `withOneGamepadOperatorOnlyEventsAreSkipped` |
| Non-blocking | SIGNAL Core never blocks; the adapter only reads booleans | (Core's scheduler tests) |
| Duplicate suppression | Rising edges, Core's duplicate rule, and cooldowns | `aFlickeringSensorIsHeldBackByTheCooldown`, `releasedIsNotReportedDuringAShot` |
| Graceful shutdown | `shutdown()` silences both gamepads; safe to call twice | `shutdownSilencesAndIsFinal` |
| Bounded diagnostic logging | `RecentLog` keeps a fixed number of lines | `diagnosticsAreBounded` |
| A SIGNAL failure cannot stop the robot | Every public method catches its own errors, turns SIGNAL off, silences the gamepads and records why | `anErrorReadingStateTurnsSignalOffWithoutStoppingTheRobot`, `aBrokenGamepadDoesNotTurnTheOtherOff` |
| Observes only | No access to motors, servos or autonomous code. The adapter receives booleans and a counter | By construction |

## Using it on DAISY

Only with the team's agreement, and only after review:

1. A DAISY programmer writes a class implementing `DaisyRobotState` from values DAISY's code already computes. **No new hardware reads** inside it.
2. Try it first with `DaisyFeedbackDemoOpMode`, then in a practice-only copy of DAISY's TeleOp.
3. Add three lines to that copy: `create(...)` in init, `update(state)` at the end of each loop, `shutdown()` in `stop()` or a `finally`.
4. Have the change reviewed by a second programmer and the mentor before it goes near a competition OpMode. Run the [hardware validation checklist](../../docs/research/hardware-validation-checklist.md) first.

Feedback never replaces DAISY's own safety mechanisms: limits, stall protection, timeouts and the Driver Station stop stay exactly as they are.
