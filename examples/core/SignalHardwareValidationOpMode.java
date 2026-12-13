package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.Disabled;
import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.Gamepad;

import org.labs10100.signal.Event;
import org.labs10100.signal.Pattern;
import org.labs10100.signal.Patterns;
import org.labs10100.signal.Priority;
import org.labs10100.signal.RecentLog;
import org.labs10100.signal.Vocabulary;
import org.labs10100.signal.ftc.Signal;

import java.util.HashSet;
import java.util.Set;

/**
 * SIGNAL hardware validation harness. Needs only a Control Hub (or Robot Controller phone), a
 * Driver Station and one or two gamepads with rumble. It uses no motors, servos or sensors, and
 * nothing on the robot moves.
 *
 * Work through docs/research/hardware-validation-checklist.md with this OpMode running, and record
 * what you feel. The telemetry shows what SIGNAL SENT to the FTC SDK. It cannot show what the
 * controller physically did: only the person holding it can confirm that.
 *
 * GAMEPAD 1
 *   A (Cross)          Motor 1 only, 600 ms
 *   B (Circle)         Motor 2 only, 600 ms
 *   X (Square)         Intensity ladder: 25%, 50%, 75%, 100%, with silences between
 *   Y (Triangle)       Short and long: 50 ms, silence, 1000 ms, silence, 50 ms
 *   D-pad up           Low-priority background hum, 3 s
 *   D-pad right        Critical warning (Mechanism fault). Interrupts everything
 *   D-pad left         Cooldown test: a tap with a 2 s cooldown. Press it quickly, several times
 *   D-pad down         Cancel everything on both gamepads
 *   Left bumper        Rapid burst: HIGH, NORMAL and LOW requested in the same loop
 *   Right bumper       Tap on gamepad 2 only
 *   Left trigger       Long hold, 5 s at 60%. For the cancel, shutdown and disconnect tests
 *   Right trigger      "Acquired" on both gamepads at once
 * GAMEPAD 2
 *   A (Cross)          Tap on gamepad 2 only, from gamepad 2
 *
 * Avoid Start, Back, Guide, Options and Share: the Driver Station uses them to assign gamepads.
 *
 * Install SIGNAL Core first (docs/core/installation.md), copy this file into TeamCode,
 * and remove @Disabled.
 */
@Disabled
@TeleOp(name = "SIGNAL: Hardware Validation", group = "SIGNAL")
public class SignalHardwareValidationOpMode extends LinearOpMode {

    // Test patterns. Each isolates one thing to check on the controller.
    static final Pattern MOTOR_1_ONLY = Pattern.builder("Motor 1 only").step(1, 0, 600).build();
    static final Pattern MOTOR_2_ONLY = Pattern.builder("Motor 2 only").step(0, 1, 600).build();
    static final Pattern INTENSITY_LADDER = Pattern.builder("Intensity ladder")
            .pulse(0.25, 400).pause(300).pulse(0.5, 400).pause(300).pulse(0.75, 400).pause(300).pulse(1, 400)
            .build();
    static final Pattern SHORT_AND_LONG = Pattern.builder("Short and long")
            .pulse(1, 50).pause(500).pulse(1, 1000).pause(500).pulse(1, 50)
            .build();
    static final Pattern BACKGROUND = Pattern.builder("Background hum").pulse(0.4, 3000).build();
    static final Pattern LONG_HOLD = Pattern.builder("Long hold").pulse(0.6, 5000).build();

    /** Which test each button started, for the telemetry. */
    private String lastRequest = "none yet";
    /** Events whose button is held, so a request is noted once per press. */
    private final Set<String> held = new HashSet<>();

    @Override
    public void runOpMode() {
        RecentLog decisions = new RecentLog(10);
        Signal signal = new Signal(gamepad1, gamepad2);
        signal.setLog(decisions);

        Event motor1 = signal.register("motor1", MOTOR_1_ONLY).gamepads(1);
        Event motor2 = signal.register("motor2", MOTOR_2_ONLY).gamepads(1);
        Event ladder = signal.register("ladder", INTENSITY_LADDER).gamepads(1);
        Event shortLong = signal.register("shortLong", SHORT_AND_LONG).gamepads(1);
        Event background = signal.register("background", BACKGROUND).gamepads(1).priority(Priority.LOW);
        Event critical = signal.register("critical", Vocabulary.MECHANISM_FAULT).gamepads(1).priority(Priority.CRITICAL);
        Event cooldown = signal.register("cooldown", Patterns.SHORT_TAP).gamepads(1).cooldownMs(2000);
        Event burstHigh = signal.register("burstHigh", Patterns.SHORT_TAP).gamepads(1).priority(Priority.HIGH);
        Event burstNormal = signal.register("burstNormal", Patterns.DOUBLE_TAP).gamepads(1);
        Event burstLow = signal.register("burstLow", Patterns.TRIPLE_TAP).gamepads(1).priority(Priority.LOW);
        Event pad2Only = signal.register("pad2Only", Patterns.DOUBLE_TAP).gamepads(2);
        Event pad2Self = signal.register("pad2Self", Patterns.SHORT_TAP).gamepads(2);
        Event longHold = signal.register("longHold", LONG_HOLD).gamepads(1);
        Event both = signal.register("both", Vocabulary.ACQUIRED).gamepads(1, 2);

        boolean[] associated = {isAssociated(gamepad1), isAssociated(gamepad2)};

        while (opModeInInit()) {
            telemetry.addLine("SIGNAL hardware validation. Nothing on the robot moves.");
            telemetry.addLine("Press START. Then follow the checklist.");
            addGamepadLines(signal);
            telemetry.update();
        }

        boolean lastBumper = false;
        boolean lastCancel = false;
        long loops = 0;
        long slowestLoopNanos = 0;
        long slowestUpdateNanos = 0;
        long loopStart = System.nanoTime();

        try {
            while (opModeIsActive()) {
                // when() plays once per press, using SIGNAL's own edge detection.
                watch(signal, motor1, gamepad1.a, "A");
                watch(signal, motor2, gamepad1.b, "B");
                watch(signal, ladder, gamepad1.x, "X");
                watch(signal, shortLong, gamepad1.y, "Y");
                watch(signal, background, gamepad1.dpad_up, "D-pad up");
                watch(signal, critical, gamepad1.dpad_right, "D-pad right");
                watch(signal, cooldown, gamepad1.dpad_left, "D-pad left");
                watch(signal, pad2Only, gamepad1.right_bumper, "Right bumper");
                watch(signal, longHold, gamepad1.left_trigger > 0.5, "Left trigger");
                watch(signal, both, gamepad1.right_trigger > 0.5, "Right trigger");
                watch(signal, pad2Self, gamepad2.a, "Gamepad 2 A");

                // Three requests in one loop: the scheduler decides their order.
                if (gamepad1.left_bumper && !lastBumper) {
                    signal.trigger(burstLow);
                    signal.trigger(burstNormal);
                    signal.trigger(burstHigh);
                    lastRequest = "Left bumper: burst of HIGH, NORMAL, LOW. Expect HIGH, then NORMAL; LOW dropped as out of date.";
                }
                lastBumper = gamepad1.left_bumper;

                if (gamepad1.dpad_down && !lastCancel) {
                    signal.cancel();
                    decisions.log("Cancel pressed: stop sent to both gamepads if SIGNAL was playing.");
                    lastRequest = "D-pad down: cancel";
                }
                lastCancel = gamepad1.dpad_down;

                watchAssociation(decisions, associated, 0, gamepad1);
                watchAssociation(decisions, associated, 1, gamepad2);

                long beforeUpdate = System.nanoTime();
                signal.update();
                slowestUpdateNanos = Math.max(slowestUpdateNanos, System.nanoTime() - beforeUpdate);

                telemetry.addLine("SOFTWARE DISPATCH ONLY. SIGNAL cannot sense vibration: record what you feel.");
                telemetry.addData("Last request", lastRequest);
                addGamepadLines(signal);
                telemetry.addLine("Decisions (newest last, time since OpMode init):");
                for (String line : decisions.lines()) telemetry.addLine("  " + line);
                long now = System.nanoTime();
                slowestLoopNanos = Math.max(slowestLoopNanos, now - loopStart);
                loopStart = now;
                loops++;
                telemetry.addData("Loops", "%d, slowest %.1f ms, slowest signal.update() %.3f ms",
                        loops, slowestLoopNanos / 1e6, slowestUpdateNanos / 1e6);
                telemetry.update();
            }
        } finally {
            // Must stop the rumble whatever happens, including the 5 s long hold.
            signal.shutdown();
        }
    }

    /**
     * Passes a button to SIGNAL, and notes the request for the telemetry when it is pressed.
     * SIGNAL's own edge detection decides what plays; this only mirrors it for display.
     */
    private void watch(Signal signal, Event event, boolean pressed, String button) {
        signal.when(event, pressed);
        boolean before = held.contains(event.name());
        if (pressed) held.add(event.name());
        else held.remove(event.name());
        if (!pressed || before) return;
        lastRequest = button + " -> event \"" + event.name() + "\", pattern \"" + event.pattern().name() + "\" ("
                + event.pattern().totalDurationMs() + " ms), " + event.getPriority()
                + (event.getCooldownMs() > 0 ? ", cooldown " + event.getCooldownMs() + " ms" : "")
                + ", gamepad(s) " + gamepads(event);
    }

    private void addGamepadLines(Signal signal) {
        addGamepadLine(signal, 1, gamepad1);
        addGamepadLine(signal, 2, gamepad2);
        for (String problem : signal.problems()) telemetry.addData("Problem", problem);
    }

    private void addGamepadLine(Signal signal, int number, Gamepad gamepad) {
        String playing = signal.playing(number);
        telemetry.addData("Gamepad " + number,
                "%s | SIGNAL: %s%s | SDK isRumbling estimate: %s",
                isAssociated(gamepad) ? "associated, " + gamepad.type() : "NOT ASSOCIATED",
                playing == null ? "quiet" : "sent " + playing,
                signal.waiting(number) > 0 ? ", " + signal.waiting(number) + " waiting" : "",
                gamepad.isRumbling() ? "yes" : "no");
    }

    /**
     * Logs when a gamepad becomes associated or unassociated. In FTC SDK 12.0.0 the Robot
     * Controller marks a gamepad ID_UNASSOCIATED when the Driver Station reports that it lost it.
     * This is read from the SDK source and has not been confirmed on hardware.
     */
    private static void watchAssociation(RecentLog log, boolean[] associated, int index, Gamepad gamepad) {
        boolean now = isAssociated(gamepad);
        if (now != associated[index]) {
            associated[index] = now;
            log.log("Gamepad " + (index + 1) + (now ? " associated." : " NOT ASSOCIATED (disconnected or unassigned)."));
        }
    }

    private static boolean isAssociated(Gamepad gamepad) {
        return gamepad.getGamepadId() != Gamepad.ID_UNASSOCIATED;
    }

    private static String gamepads(Event event) {
        if (event.playsOn(1) && event.playsOn(2)) return "1 and 2";
        return event.playsOn(1) ? "1" : "2";
    }
}
