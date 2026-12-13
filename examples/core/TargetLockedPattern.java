package org.firstinspires.ftc.teamcode;

import org.labs10100.signal.Pattern;

/**
 * Target locked
 *
 * Two crisp pulses on both motors.
 *
 * Made with SIGNAL Studio, for SIGNAL Core.
 * Register it once, in init:
 *   signal.register("targetLocked", TargetLockedPattern.PATTERN);
 */
public final class TargetLockedPattern {
    public static final Pattern PATTERN =
            Pattern.builder("Target locked")
                    .description("Two crisp pulses on both motors.")
                    .step(1.0, 1.0, 120)
                    .step(0.0, 0.0, 80)
                    .step(1.0, 1.0, 120)
                    .build();

    private TargetLockedPattern() {}
}
