package org.firstinspires.ftc.teamcode;

/**
 * PLACEHOLDER. None of these methods exist in DAISY's code. They are named here so the SIGNAL
 * adapter can be written and tested before anyone connects it to the real robot.
 *
 * <p>To use the adapter on DAISY, a programmer who knows DAISY's code writes a small class that
 * implements this interface by returning values DAISY's own code has already computed this loop.
 * That class should be reviewed by the team before it goes near a competition OpMode.
 *
 * <p>Rules for an implementation:
 * <ul>
 *   <li>Return values the robot loop already read. Do not read sensors or hardware here: SIGNAL
 *       must not add hardware reads or slow the loop down.</li>
 *   <li>Do not change robot state. SIGNAL only observes.</li>
 *   <li>Return quickly and never block.</li>
 * </ul>
 */
public interface DaisyRobotState {
    /** PLACEHOLDER. True while the robot holds at least one artifact. */
    boolean holdingArtifact();

    /** PLACEHOLDER. True while the shooter is up to speed and aimed, ready to fire. */
    boolean shooterReady();

    /**
     * PLACEHOLDER. True while the robot is deliberately feeding an artifact into the shooter. Used
     * so that an artifact leaving during a shot is not also reported as "released".
     */
    boolean shooterFiring();

    /** PLACEHOLDER. How many shots have completed since the OpMode started. Never goes down. */
    int shotsCompleted();

    /** PLACEHOLDER. True while the intake is detected as jammed. */
    boolean intakeJammed();

    /** PLACEHOLDER. True while any mechanism reports a fault the drivers must know about. */
    boolean mechanismFault();
}
