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

## What has been checked

Every file here compiles against FTC SDK RobotCore 12.0.0 (`./gradlew compileFtc` in `core/`). None has been run on a robot yet.
