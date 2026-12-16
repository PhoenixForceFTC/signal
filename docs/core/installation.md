# Installing SIGNAL Core

SIGNAL Core is a folder of Java source files. You copy it into your TeamCode module. There is nothing to download at competition, no Gradle change, and no internet connection needed on the robot.

This is the simplest method for a developer preview. A Maven package may follow once the API is stable.

## Requirements

- An FTC Android Studio project (the `FtcRobotController` repository).
- **FTC SDK 12.0.0** is the only version Core has been compiled against. Core uses `Gamepad.RumbleEffect`, which first appeared in SDK 7.0, so earlier versions from 7.0 may work, but this has not been checked.
- A gamepad with rumble, such as a PlayStation DualShock 4 or an Xbox controller. The Logitech F310 has no rumble.
- Java 8 language level, which the FTC project already uses.

OnBot Java and Blocks have not been tried.

## Steps

1. Download `signal-core-<version>.zip` from the [Releases page](https://github.com/PhoenixForceFTC/signal/releases).
2. Unzip it into your project's `TeamCode/src/main/java/`. It holds one folder, `org/labs10100`, which lands beside your own code. (Or clone the repository and copy `core/src/main/java/org/labs10100` into `TeamCode/src/main/java/org/`.) You should end up with:

   ```
   TeamCode/src/main/java/
     org/
       firstinspires/ftc/teamcode/   (your code, unchanged)
       labs10100/signal/             (SIGNAL Core)
         Pattern.java, Patterns.java, SignalCore.java, ...
         ftc/
           Signal.java
           GamepadOutput.java
   ```

3. Build the project in Android Studio (Build > Make Project). It should compile with no other changes.
4. Optionally, copy [`examples/core/SignalDemoOpMode.java`](../../examples/core/SignalDemoOpMode.java) into `TeamCode/src/main/java/org/firstinspires/ftc/teamcode/`, remove its `@Disabled` line, and run "SIGNAL: Core Demo" from the Driver Station. It needs only gamepad 1.

Do not edit the copied files. To update SIGNAL Core, delete the `labs10100` folder and copy the new one.

## Add it to an OpMode

```java
import org.labs10100.signal.Event;
import org.labs10100.signal.Patterns;
import org.labs10100.signal.Priority;
import org.labs10100.signal.ftc.Signal;
```

**LinearOpMode:**

```java
Signal signal = new Signal(gamepad1);
Event acquired = signal.register("acquired", Patterns.DOUBLE_TAP);

waitForStart();
try {
    while (opModeIsActive()) {
        // ... your existing code ...
        signal.when(acquired, intake.hasGamePiece());
        signal.update();
    }
} finally {
    signal.shutdown();
}
```

**Iterative OpMode:**

```java
private Signal signal;
private Event acquired;

@Override public void init() {
    signal = new Signal(gamepad1);
    acquired = signal.register("acquired", Patterns.DOUBLE_TAP);
}

@Override public void loop() {
    signal.when(acquired, intake.hasGamePiece());
    signal.update();
}

@Override public void stop() {
    signal.shutdown();
}
```

The SDK skips `stop()` if `loop()` throws. The pattern that was playing then ends by itself, within its length.

`intake.hasGamePiece()` stands for any `boolean` your code already has: a sensor reading, a state machine state, a timer check. SIGNAL does not need to know about your hardware.

Next: the [API reference](api.md), or [using patterns from Studio](studio-to-core.md).
