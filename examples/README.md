# Examples

- `TargetLockedRumble.java` is exactly what Studio exports for `spec/v1/fixtures/valid/target-locked.json`. A Studio test compares the two, so if the exporter changes on purpose, update this file too.
- `SignalRumbleExample.java` is an OpMode that plays it once each time A (Cross) is pressed.

Copy both into `TeamCode/src/main/java/org/firstinspires/ftc/teamcode/` and remove `@Disabled`.

Both compile against the FTC SDK 12.0.0 RobotCore API. Neither has been run on a robot yet.
