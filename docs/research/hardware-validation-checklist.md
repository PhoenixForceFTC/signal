# SIGNAL hardware validation checklist

Print this, or copy it into your engineering notebook, and fill it in by hand while running **SIGNAL: Hardware Validation** ([`examples/core/SignalHardwareValidationOpMode.java`](../../examples/core/SignalHardwareValidationOpMode.java)).

**Nothing on the robot moves during these tests.** The OpMode uses no motors, servos or sensors. Still follow your team's normal safety rules around a powered robot.

## Two columns, two kinds of evidence

Every check has two results. Keep them apart.

- **Dispatched (software):** what the telemetry says SIGNAL sent to the FTC SDK. This proves the code ran. It does **not** prove the controller vibrated.
- **Felt (physical):** what the person holding the controller felt. Only this counts as physical verification. Write **Y** (felt as expected), **N** (not felt, or wrong), or **?** (unsure). Never fill this column in from the telemetry.

A check passes only when both columns agree with the expected result. Record a failure exactly as it happened; do not repeat the check until it passes and record only the pass.

## Before you start

| Item | Record |
| --- | --- |
| Date and time | |
| Tester(s) and who holds each controller | (initials only) |
| Robot Controller: Control Hub / phone, and its firmware | |
| Driver Station: device and app version | |
| FTC SDK version in the project | |
| SIGNAL commit (`git rev-parse --short HEAD`) | |
| Gamepad 1: model, wired or wireless, battery level | |
| Gamepad 2: model, wired or wireless, battery level | |
| Room conditions that affect feel (gloves, cold hands, noise) | |

Setup:

1. Install SIGNAL Core ([installation guide](../core/installation.md)), copy the validation OpMode into TeamCode, remove `@Disabled`, and build.
2. Connect both gamepads to the Driver Station and assign them (Start + A, Start + B).
3. Select **SIGNAL: Hardware Validation** and press INIT. Telemetry should say both gamepads are **associated**. Record what it shows: ______________
4. Press START.

Do not use Start, Back, Guide, Options or Share during the tests: the Driver Station uses them.

## A. Motor channels (gamepad 1)

| # | Action | Expected | Dispatched | Felt | Notes |
| --- | --- | --- | --- | --- | --- |
| A1 | Press **A** | 600 ms on motor 1 only (`rumble1`, the large motor) | | | Which side or motor did you feel? |
| A2 | Press **B** | 600 ms on motor 2 only (`rumble2`, the small motor) | | | Which side? Different from A1? |
| A3 | Hold **A** for 3 s | Plays once, not repeatedly | | | |

## B. Intensities

| # | Action | Expected | Dispatched | Felt | Notes |
| --- | --- | --- | --- | --- | --- |
| B1 | Press **X** | Four pulses at 25%, 50%, 75%, 100%, silence between | | | Which levels could you feel at all? |
| B2 | Press **X** again, eyes closed | Each step stronger than the last | | | Could you tell all four apart? |

## C. Short and long pulses, silent intervals

| # | Action | Expected | Dispatched | Felt | Notes |
| --- | --- | --- | --- | --- | --- |
| C1 | Press **Y** | 50 ms tap, 500 ms silence, 1000 ms pulse, 500 ms silence, 50 ms tap | | | Were both 50 ms taps felt? |
| C2 | Press **Y** | The silences are clearly silent, not a weak buzz | | | |
| C3 | After C1 | Rumble stops cleanly after the last step | | | |

## D. Rapid event sequence (left bumper)

The bumper requests HIGH, NORMAL and LOW events in the same loop.

| # | Action | Expected | Dispatched | Felt | Notes |
| --- | --- | --- | --- | --- | --- |
| D1 | Press **left bumper** once | Log: three `queued` lines, then HIGH (short tap) plays, then NORMAL (double tap) after a short gap. LOW is dropped "because it waited too long" | | | |
| D2 | Same | You feel one tap, a pause, then two taps, and nothing after | | | |
| D3 | Press it five times quickly | No crash; problems list stays empty; feedback stays readable | | | |

## E. Priority interruption

| # | Action | Expected | Dispatched | Felt | Notes |
| --- | --- | --- | --- | --- | --- |
| E1 | Press **D-pad up**, then within 1 s **D-pad right** | Low hum starts; critical "dash dash dash" interrupts it at once; log shows `interrupts` | | | How quickly did the hum stop? |
| E2 | Press **D-pad right**, then **A** while it plays | A waits and is dropped as out of date; the warning is not interrupted | | | |

## F. Cooldown

| # | Action | Expected | Dispatched | Felt | Notes |
| --- | --- | --- | --- | --- | --- |
| F1 | Press **D-pad left** 4 times within 2 s | One tap; the others are dropped "because its cooldown has not passed" | | | |
| F2 | Wait 2 s, press again | Plays again | | | |

## G. Independent gamepads and disconnection

| # | Action | Expected | Dispatched | Felt | Notes |
| --- | --- | --- | --- | --- | --- |
| G1 | Press **right bumper** (gamepad 1) | Double tap on gamepad **2 only** | | Pad 1: / Pad 2: | |
| G2 | Press **A on gamepad 2** | Tap on gamepad 2 only | | Pad 1: / Pad 2: | |
| G3 | Pull **left trigger** on gamepad 1, then press **A on gamepad 2** | Gamepad 1 holds for 5 s; gamepad 2's tap is not blocked or delayed by it | | | |
| G4 | Pull **right trigger** | "Acquired" (dot dot) on both gamepads at once | | | Did both start together? |
| G5 | During a 5 s **left trigger** hold, unplug or switch off gamepad 1 | Record: what telemetry says about association, whether the OpMode keeps running, any problems shown | | n/a | |
| G6 | Reconnect gamepad 1 and reassign it | Record: does the rest of the old pattern play? Does a new press work? | | | |
| G7 | With gamepad 1 still disconnected, press **A on gamepad 2** | Gamepad 2 still plays its tap | | | |

## H. Cancellation

| # | Action | Expected | Dispatched | Felt | Notes |
| --- | --- | --- | --- | --- | --- |
| H1 | Pull **left trigger** (5 s hold), then press **D-pad down** after 1 s | Rumble stops; log shows cancel | | | Delay between press and stop? |
| H2 | Press **D-pad down** with nothing playing | Nothing happens; no problems | | | |

## I. Shutdown

| # | Action | Expected | Dispatched | Felt | Notes |
| --- | --- | --- | --- | --- | --- |
| I1 | Pull **left trigger**, then press **STOP** on the Driver Station after 1 s | Rumble stops on both gamepads | n/a | | Delay? |
| I2 | Restart the OpMode, press **D-pad up**, press STOP during the hum | Rumble stops | n/a | | |
| I3 | Start the OpMode again | No leftover rumble; telemetry normal | | | |

## J. Loop timing

| # | Read from telemetry after all tests | Value |
| --- | --- | --- |
| J1 | Slowest loop (ms) | |
| J2 | Slowest `signal.update()` (ms) | |
| J3 | Number of loops | |

The slowest loop includes telemetry and Driver Station traffic, so it is an upper bound for SIGNAL's cost, not a measurement of it.

## Summary

| Section | Pass / fail / not run | Main observation |
| --- | --- | --- |
| A Channels | | |
| B Intensities | | |
| C Timing and silence | | |
| D Rapid sequence | | |
| E Priority | | |
| F Cooldown | | |
| G Gamepads and disconnection | | |
| H Cancel | | |
| I Shutdown | | |
| J Loop timing | | |

Transfer the results into the [hardware validation report](hardware-validation-report.md). Run the whole checklist again for each controller model you intend to use.
