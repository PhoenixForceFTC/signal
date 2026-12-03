package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.Disabled;
import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;

/**
 * Plays an exported SIGNAL pattern once each time A (Cross) is pressed.
 *
 * Copy this file and TargetLockedRumble.java into TeamCode, then remove @Disabled.
 * In a real robot, replace the button with a sensor or state change.
 */
@Disabled
@TeleOp(name = "SIGNAL: Rumble Example", group = "SIGNAL")
public class SignalRumbleExample extends LinearOpMode {
    @Override
    public void runOpMode() {
        waitForStart();

        boolean wasPressed = false;
        while (opModeIsActive()) {
            boolean isPressed = gamepad1.a;

            // Only on the moment of the press. Starting an effect every loop would restart it forever.
            if (isPressed && !wasPressed) {
                gamepad1.runRumbleEffect(TargetLockedRumble.EFFECT); // returns immediately
            }
            wasPressed = isPressed;

            telemetry.addData("Rumbling", gamepad1.isRumbling());
            telemetry.update();
        }
    }
}
