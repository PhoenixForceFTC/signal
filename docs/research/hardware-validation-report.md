# SIGNAL hardware validation report

> **Template.** Copy this file (for example to `hardware-validation-2027-01-15-dualshock4.md`), fill it in from a completed [checklist](hardware-validation-checklist.md), and keep the checklist pages with it. Until someone has done that, **SIGNAL has not been physically validated.**

**Status:** PENDING — no hardware test has been performed.

## 1. Summary

One paragraph: what was tested, on what, and the overall result. State plainly what failed or could not be tested.

## 2. Configuration

| Item | Value |
| --- | --- |
| Date | |
| Testers (initials, roles) | |
| SIGNAL commit | |
| FTC SDK version | |
| Robot Controller (Control Hub or phone), firmware | |
| Driver Station device and app version | |
| Gamepad 1 model, connection, battery | |
| Gamepad 2 model, connection, battery | |
| OpMode | SIGNAL: Hardware Validation |
| Deviations from the checklist | |

## 3. Results

Copy each section's results. Keep "dispatched" (software) and "felt" (physical) separate.

| Check | Expected | Dispatched | Felt (Y / N / ?) | Notes |
| --- | --- | --- | --- | --- |
| A1 Motor 1 only | | | | |
| A2 Motor 2 only | | | | |
| A3 Held button plays once | | | | |
| B1 Lowest perceptible intensity | | | | |
| B2 Four intensities distinguishable | | | | |
| C1 50 ms taps perceptible | | | | |
| C2 Silences are silent | | | | |
| C3 Stops after last step | | | | |
| D1–D3 Rapid sequence | | | | |
| E1 Critical interrupts low | | | | |
| E2 Normal does not interrupt critical | | | | |
| F1–F2 Cooldown | | | | |
| G1–G4 Independent gamepads | | | | |
| G5–G7 Disconnection and reconnection | | | | |
| H1–H2 Cancel | | | | |
| I1–I3 Shutdown | | | | |
| J Slowest loop / slowest update | | | | |

## 4. Observations

Anything unexpected, with times where you measured them. Include failures, odd behaviour, and how sure each tester was.

## 5. Controller-specific findings

For each controller model: which motors responded, the lowest intensity felt, the shortest pulse felt, and anything that differed from the other model.

## 6. Limitations of this test

- Felt results come from the testers present and are subjective.
- Delays were judged by feel or by stopwatch, not measured with instruments, unless stated.
- One session, on one Robot Controller and Driver Station.
- (Add your own.)

## 7. Actions

| Finding | Action | Owner (initials) | Issue link |
| --- | --- | --- | --- |
| | | | |

## 8. Sign-off

| Role | Initials | Date |
| --- | --- | --- |
| Tester | | |
| Reviewer (mentor or second team member) | | |
