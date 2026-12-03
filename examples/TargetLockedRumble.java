package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.hardware.Gamepad;

/**
 * Target locked
 *
 * Two crisp pulses on both motors.
 *
 * Made with SIGNAL Studio.
 * Call once per event, not every loop:
 *   gamepad1.runRumbleEffect(TargetLockedRumble.EFFECT);
 */
public final class TargetLockedRumble {
    public static final Gamepad.RumbleEffect EFFECT =
            new Gamepad.RumbleEffect.Builder()
                    .addStep(1.0, 1.0, 120)
                    .addStep(0.0, 0.0, 80)
                    .addStep(1.0, 1.0, 120)
                    .build();

    private TargetLockedRumble() {}
}
