package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.Disabled;
import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;

import org.labs10100.signal.Event;
import org.labs10100.signal.Patterns;
import org.labs10100.signal.Priority;
import org.labs10100.signal.ftc.Signal;

/**
 * Try SIGNAL Core with nothing but a Control Hub (or phone) and one gamepad with rumble.
 * No motors, servos or sensors are used. The buttons stand in for robot events.
 *
 *   A (Cross)       Short tap. Hold it: it plays once, because only the press is an event.
 *   B (Circle)      Double tap, with a 1.5 second cooldown. Press it twice quickly.
 *   X (Square)      Heartbeat, low priority. Almost anything interrupts it.
 *   Y (Triangle)    Warning, critical priority. Interrupts everything; nothing interrupts it.
 *   D-pad down      Cancel whatever is playing.
 *
 * Things to try: press X, then Y: the warning cuts the heartbeat off. Press Y, then A: the tap
 * waits, and is dropped because the warning is still playing half a second later.
 *
 * Install SIGNAL Core first (docs/core/installation.md), copy this file into TeamCode,
 * and remove @Disabled.
 */
@Disabled
@TeleOp(name = "SIGNAL: Core Demo", group = "SIGNAL")
public class SignalDemoOpMode extends LinearOpMode {
    @Override
    public void runOpMode() {
        Signal signal = new Signal(gamepad1);

        // Keeping each Event lets the compiler catch a misspelled event in the loop.
        Event confirm = signal.register("confirm", Patterns.SHORT_TAP);
        Event twice = signal.register("double", Patterns.DOUBLE_TAP).cooldownMs(1500);
        Event background = signal.register("background", Patterns.HEARTBEAT).priority(Priority.LOW);
        Event warning = signal.register("warning", Patterns.ATTENTION_REQUIRED).priority(Priority.CRITICAL);
        Event started = signal.register("started", Patterns.ACTION_COMPLETED);

        telemetry.addLine("A tap · B double (cooldown) · X heartbeat (low) · Y warning (critical) · D-pad down cancel");
        telemetry.update();
        waitForStart();

        try {
            signal.trigger(started); // Something that is already an event: no condition needed.

            while (opModeIsActive()) {
                // Pass each condition every loop. SIGNAL plays only when it changes to true.
                signal.when(confirm, gamepad1.a);
                signal.when(twice, gamepad1.b);
                signal.when(background, gamepad1.x);
                signal.when(warning, gamepad1.y);
                if (gamepad1.dpad_down) signal.cancel();

                signal.update(); // Once per loop, after the events. Never blocks.

                telemetry.addData("SIGNAL", signal.status()); // Also lists any problems found.
                telemetry.addLine("Try X then Y: the warning interrupts the heartbeat.");
                telemetry.addLine("Try Y then A: the tap is dropped, not played late.");
                telemetry.update();
            }
        } finally {
            signal.shutdown(); // Stops all rumble, even if the OpMode ends with an error.
        }
    }
}
