package org.labs10100.signal.ftc;

import com.qualcomm.robotcore.hardware.Gamepad;
import com.qualcomm.robotcore.util.RobotLog;

import org.labs10100.signal.HapticOutput;
import org.labs10100.signal.SignalCore;
import org.labs10100.signal.SignalLog;

/**
 * SIGNAL Core for FTC OpModes: event-driven gamepad rumble.
 *
 * <pre>{@code
 * Signal signal = new Signal(gamepad1);
 * signal.register("acquired", Patterns.DOUBLE_TAP);
 * signal.register("jammed", Patterns.MECHANISM_JAMMED).priority(Priority.HIGH);
 *
 * while (opModeIsActive()) {
 *     signal.when("acquired", intake.hasGamePiece());
 *     signal.when("jammed", intake.isJammed());
 *     signal.update();
 * }
 * signal.shutdown();
 * }</pre>
 *
 * <p>All the behaviour is in {@link SignalCore}; this class only connects it to gamepads.
 */
public class Signal extends SignalCore {
    /** Feedback on one gamepad, usually gamepad1. */
    public Signal(Gamepad gamepad) {
        super(outputs(gamepad));
    }

    /**
     * Feedback on two gamepads. Events play on both unless told otherwise with
     * {@code .gamepads(1)} or {@code .gamepads(2)}, numbered in the order given here.
     */
    public Signal(Gamepad first, Gamepad second) {
        super(outputs(first, second));
    }

    /** Writes each new problem to the Robot Controller log as a warning, tagged "SIGNAL". */
    @Override
    protected void problemFound(String problem) {
        RobotLog.ww("SIGNAL", problem);
    }

    /** A log that writes each SIGNAL decision to the Robot Controller log, tagged "SIGNAL". */
    public static SignalLog robotLog() {
        return new SignalLog() {
            @Override
            public void log(String message) {
                RobotLog.ii("SIGNAL", message);
            }
        };
    }

    private static HapticOutput[] outputs(Gamepad... gamepads) {
        HapticOutput[] outputs = new HapticOutput[gamepads.length];
        for (int i = 0; i < gamepads.length; i++) {
            if (gamepads[i] == null) {
                // The SDK sets gamepad1 and gamepad2 just before init() and runOpMode() run.
                throw new IllegalArgumentException("Gamepad " + (i + 1) + " is null. Create the Signal inside "
                        + "init() or runOpMode(), not where the OpMode's fields are declared.");
            }
            outputs[i] = new GamepadOutput(gamepads[i]);
        }
        return outputs;
    }
}
