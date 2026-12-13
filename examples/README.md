# Examples

## FTC SDK only

These need nothing but the FTC SDK.

- `TargetLockedRumble.java` is exactly what Studio exports for `spec/v1/fixtures/valid/target-locked.json`. A Studio test compares the two, so if the exporter changes on purpose, update this file too.
- `SignalRumbleExample.java` is an OpMode that plays it once each time A (Cross) is pressed.

Copy both into `TeamCode/src/main/java/org/firstinspires/ftc/teamcode/` and remove `@Disabled`.

## SIGNAL Core

These need [SIGNAL Core installed](../docs/core/installation.md).

- `core/SignalDemoOpMode.java` tries Core with only a gamepad: no motors, servos or sensors. Buttons stand in for robot events, to show edge detection, a cooldown, priority interruption, dropped late feedback, cancelling and shutdown. Instructions are at the top of the file.
- `core/TargetLockedPattern.java` is exactly what Studio exports for SIGNAL Core from the same fixture. Studio's tests compare it with the exporter's output, and Core's tests compile it and compare it with the JSON file.

Copy them into `TeamCode/src/main/java/org/firstinspires/ftc/teamcode/` and remove `@Disabled`.

- `core/SignalHardwareValidationOpMode.java` is a test harness for real controllers. Buttons play patterns that isolate each motor, intensity, short and long pulses, silences, a rapid burst, priority interruption, a cooldown, gamepad-2-only and both-gamepad playback, cancel and a 5 s hold for the shutdown and disconnection tests. Telemetry shows each request, SIGNAL's decisions, gamepad association, and loop timing, and says plainly that it shows software dispatch only. Use it with the [hardware validation checklist](../docs/research/hardware-validation-checklist.md).

## DAISY

[`daisy/`](daisy/) shows how Phoenix Force's DAISY robot could use SIGNAL, through a placeholder state interface. See its [README](daisy/README.md). It is an example, not competition code.

## What has been checked

Every file here compiles against FTC SDK RobotCore 12.0.0 (`./gradlew compileFtc` in `core/`). `DaisyFeedback` is also unit-tested with fake gamepads. None has been run on a robot yet.
