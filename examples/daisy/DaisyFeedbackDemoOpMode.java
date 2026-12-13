package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.Disabled;
import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;

import org.labs10100.signal.ftc.Signal;

/**
 * Tries the DAISY feedback example with no robot mechanisms: gamepad 2's buttons stand in for
 * DAISY's state, so the patterns, priorities and gamepad targeting can be felt and checked before
 * anyone connects the adapter to the real robot.
 *
 * GAMEPAD 2 (pretend robot state; hold a button for "true")
 *   A (Cross)        holding an artifact. Release A to "release" it
 *   B (Circle)       shooter firing. Hold B while releasing A: a shot, so no "released"
 *   X (Square)       a shot completed: each press counts one more
 *   Y (Triangle)     shooter ready
 *   Left bumper      intake jammed
 *   Right bumper     mechanism fault
 * GAMEPAD 1
 *   D-pad up / down  turn SIGNAL on / off while running
 *
 * Feedback goes where DaisyFeedback.Config says: acquired and released to gamepad 1, ready and
 * shot to gamepad 2, jammed and fault to both.
 *
 * This is not competition code and does not use any of DAISY's real classes. Install SIGNAL Core,
 * copy this folder's three files into TeamCode, and remove @Disabled.
 */
@Disabled
@TeleOp(name = "SIGNAL: DAISY Feedback Demo", group = "SIGNAL")
public class DaisyFeedbackDemoOpMode extends LinearOpMode {

    /** Pretend robot state, set from gamepad 2. In DAISY, this would wrap DAISY's own state. */
    private static final class ButtonState implements DaisyRobotState {
        boolean holding, firing, ready, jammed, fault;
        int shots;

        @Override public boolean holdingArtifact() { return holding; }
        @Override public boolean shooterReady() { return ready; }
        @Override public boolean shooterFiring() { return firing; }
        @Override public int shotsCompleted() { return shots; }
        @Override public boolean intakeJammed() { return jammed; }
        @Override public boolean mechanismFault() { return fault; }
    }

    @Override
    public void runOpMode() {
        DaisyFeedback.Config config = new DaisyFeedback.Config();
        DaisyFeedback feedback;
        try {
            feedback = DaisyFeedback.create(config.enabled ? new Signal(gamepad1, gamepad2) : null, config);
        } catch (RuntimeException e) {
            // Even creating the Signal must not stop the OpMode.
            feedback = DaisyFeedback.create(null, config);
            telemetry.addData("SIGNAL", "could not start: %s", e);
        }

        ButtonState state = new ButtonState();
        boolean lastX = false;

        telemetry.addLine("Gamepad 2 pretends to be the robot. See the comment at the top of this file.");
        telemetry.addData("SIGNAL", feedback.status());
        telemetry.update();
        waitForStart();

        try {
            while (opModeIsActive()) {
                // The robot's own code would run here and is not affected by SIGNAL.
                state.holding = gamepad2.a;
                state.firing = gamepad2.b;
                state.ready = gamepad2.y;
                state.jammed = gamepad2.left_bumper;
                state.fault = gamepad2.right_bumper;
                if (gamepad2.x && !lastX) state.shots++;
                lastX = gamepad2.x;

                if (gamepad1.dpad_up) feedback.setEnabled(true);
                if (gamepad1.dpad_down) feedback.setEnabled(false);

                feedback.update(state); // After the robot's code. Never throws.

                telemetry.addData("SIGNAL", feedback.status());
                telemetry.addData("Shots", state.shots);
                for (String line : feedback.diagnostics()) telemetry.addLine(line);
                telemetry.update();
            }
        } finally {
            feedback.shutdown();
        }
    }
}
