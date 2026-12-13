package org.firstinspires.ftc.teamcode;

import org.labs10100.signal.Event;
import org.labs10100.signal.Pattern;
import org.labs10100.signal.Priority;
import org.labs10100.signal.RecentLog;
import org.labs10100.signal.SignalCore;
import org.labs10100.signal.Vocabulary;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * EXAMPLE, NOT COMPETITION CODE. Haptic feedback for Phoenix Force's DAISY robot, built on SIGNAL
 * Core and the SIGNAL tactile vocabulary. It reads robot state through {@link DaisyRobotState},
 * whose methods are placeholders until a DAISY programmer implements them.
 *
 * <p>What it guarantees:
 * <ul>
 *   <li><b>Observes only.</b> It never commands a motor, servo or autonomous decision. It only
 *       reads the state it is given and rumbles gamepads.</li>
 *   <li><b>Cannot stop the robot.</b> Every method catches its own errors. After an error SIGNAL
 *       turns itself off, silences the gamepads, and records why; the robot keeps running.</li>
 *   <li><b>Non-blocking.</b> No sleeping, waiting, threads or hardware reads.</li>
 *   <li><b>Plays on the change.</b> Each state plays once when it becomes true. Cooldowns and
 *       SIGNAL's duplicate suppression stop a flickering sensor from rumbling over and over.</li>
 *   <li><b>Bounded logging.</b> Diagnostics keep a fixed number of recent lines.</li>
 * </ul>
 *
 * <pre>{@code
 * // init:
 * DaisyFeedback feedback = DaisyFeedback.create(new Signal(gamepad1, gamepad2), new DaisyFeedback.Config());
 * // loop, after the robot's own code:
 * feedback.update(robotState);
 * // stop, or a finally block:
 * feedback.shutdown();
 * }</pre>
 */
public final class DaisyFeedback {

    /** Settings. Change the fields before calling {@link DaisyFeedback#create}. */
    public static final class Config {
        /** The global switch. False: SIGNAL never rumbles and does nothing in the loop. */
        public boolean enabled = true;

        /** Keep recent SIGNAL decisions for telemetry. */
        public boolean diagnostics = true;
        /** How many recent decision lines to keep. */
        public int diagnosticLines = 12;

        // Which gamepads feel each event: 1 is the first gamepad given to Signal (usually the
        // driver), 2 the second (usually the operator). A gamepad that does not exist is skipped.
        // An empty list turns the event off.
        public int[] acquiredOn = {1};
        public int[] releasedOn = {1};
        public int[] readyOn = {2};
        public int[] shotOn = {2};
        public int[] jammedOn = {1, 2};
        public int[] faultOn = {1, 2};

        // Cooldowns, in milliseconds, against flickering sensors. First guesses, not tuned.
        public long acquiredCooldownMs = 500;
        public long releasedCooldownMs = 500;
        public long readyCooldownMs = 1000;
        public long jammedCooldownMs = 3000;
        public long faultCooldownMs = 5000;
    }

    private final SignalCore signal;
    private final RecentLog log;
    private final List<String> notes = new ArrayList<>();
    /** True once every event is registered. */
    private boolean configured;
    /** True after an error or shutdown. SIGNAL then stays off. */
    private boolean finished;
    private boolean enabled;
    private String offReason;

    private Event acquired;
    private Event released;
    private Event ready;
    private Event shot;
    private Event jammed;
    private Event fault;

    private boolean wasHolding;
    private int lastShots;
    private boolean seenState;

    /**
     * Sets SIGNAL up for DAISY. Never throws: a mistake leaves SIGNAL off and says why in
     * {@link #status()}.
     *
     * @param signal a new Signal, such as {@code new Signal(gamepad1, gamepad2)}; may be null
     *     when SIGNAL is turned off
     */
    public static DaisyFeedback create(SignalCore signal, Config config) {
        return new DaisyFeedback(signal, config == null ? new Config() : config);
    }

    private DaisyFeedback(SignalCore signal, Config config) {
        this.signal = signal;
        this.log = config.diagnostics ? new RecentLog(Math.max(1, Math.min(config.diagnosticLines, 100))) : null;
        if (!config.enabled) {
            offReason = "turned off in Config";
            return;
        }
        if (signal == null) {
            offReason = "no Signal was given";
            return;
        }
        try {
            if (log != null) signal.setLog(log);
            acquired = register("acquired", Vocabulary.ACQUIRED, Priority.NORMAL, config.acquiredCooldownMs, config.acquiredOn);
            released = register("released", Vocabulary.RELEASED, Priority.NORMAL, config.releasedCooldownMs, config.releasedOn);
            ready = register("shooterReady", Vocabulary.READY_TO_SHOOT, Priority.NORMAL, config.readyCooldownMs, config.readyOn);
            shot = register("shotCompleted", Vocabulary.SHOT_FIRED, Priority.LOW, 0, config.shotOn);
            jammed = register("intakeJammed", Vocabulary.INTAKE_JAMMED, Priority.HIGH, config.jammedCooldownMs, config.jammedOn);
            fault = register("mechanismFault", Vocabulary.MECHANISM_FAULT, Priority.CRITICAL, config.faultCooldownMs, config.faultOn);
            configured = true;
            enabled = true;
        } catch (RuntimeException e) {
            turnOff("setup failed: " + e);
        }
    }

    /**
     * Watches the robot's state and plays feedback. Call once per loop, after the robot's own
     * code. Never throws.
     */
    public void update(DaisyRobotState state) {
        if (!enabled) return;
        try {
            boolean holding = state.holdingArtifact();
            boolean firing = state.shooterFiring();
            int shots = state.shotsCompleted();

            if (acquired != null) signal.when(acquired, holding);
            // Released: holding became false while not firing. A shot is reported as a shot.
            if (released != null && seenState && wasHolding && !holding && !firing) signal.trigger(released);
            if (ready != null) signal.when(ready, state.shooterReady());
            if (shot != null && seenState && shots > lastShots) signal.trigger(shot);
            if (jammed != null) signal.when(jammed, state.intakeJammed());
            if (fault != null) signal.when(fault, state.mechanismFault());

            wasHolding = holding;
            lastShots = shots;
            seenState = true;
            signal.update();
        } catch (RuntimeException e) {
            turnOff("error in update: " + e);
        }
    }

    /**
     * Turns feedback on or off while running, for example for experiment condition A (off) and
     * B (on). Turning off silences the gamepads. Turning on starts watching afresh, so a state
     * that is already true does not play. Has no effect after an error or shutdown.
     */
    public void setEnabled(boolean on) {
        if (!configured || finished || on == enabled) return;
        try {
            signal.reset();
            seenState = false;
            enabled = on;
            offReason = on ? null : "turned off at run time";
            note(on ? "SIGNAL turned on." : "SIGNAL turned off.");
        } catch (RuntimeException e) {
            turnOff("error while switching: " + e);
        }
    }

    /** True while feedback is playing when the state changes. */
    public boolean isEnabled() {
        return enabled;
    }

    /** Stops all rumble. Call when the OpMode stops. Safe to call more than once. Never throws. */
    public void shutdown() {
        if (!finished) offReason = enabled || offReason == null ? "shut down" : offReason;
        enabled = false;
        finished = true;
        if (signal == null) return;
        try {
            signal.shutdown();
        } catch (RuntimeException e) {
            note("shutdown error: " + e);
        }
    }

    /** One short line for telemetry. */
    public String status() {
        if (!enabled) return "SIGNAL off: " + offReason;
        try {
            return signal.status();
        } catch (RuntimeException e) {
            return "SIGNAL status unavailable: " + e;
        }
    }

    /** Recent decisions and notes, oldest first. Empty when diagnostics are off. */
    public List<String> diagnostics() {
        if (log == null) return Collections.unmodifiableList(new ArrayList<>(notes));
        return log.lines();
    }

    private Event register(String name, Pattern pattern, Priority priority, long cooldownMs, int[] wanted) {
        int[] targets = existing(wanted, signal.gamepadCount());
        if (targets.length == 0) {
            note("\"" + name + "\" is off: none of its gamepads exist.");
            return null;
        }
        return signal.register(name, pattern).priority(priority).cooldownMs(cooldownMs).gamepads(targets);
    }

    /** The gamepad numbers that exist, in order, without repeats. */
    public static int[] existing(int[] wanted, int count) {
        if (wanted == null) return new int[0];
        boolean[] chosen = new boolean[count + 1];
        int found = 0;
        for (int number : wanted) {
            if (number >= 1 && number <= count && !chosen[number]) {
                chosen[number] = true;
                found++;
            }
        }
        int[] result = new int[found];
        int i = 0;
        for (int number = 1; number <= count; number++) if (chosen[number]) result[i++] = number;
        return result;
    }

    private void turnOff(String reason) {
        enabled = false;
        finished = true;
        offReason = reason;
        note("SIGNAL off: " + reason);
        if (signal == null) return;
        try {
            signal.shutdown(); // Silences the gamepads so nothing keeps rumbling after an error.
        } catch (RuntimeException ignored) {
            // Nothing more can be done, and the robot must keep running.
        }
    }

    private void note(String message) {
        if (log != null) {
            log.log(message);
        } else {
            if (notes.size() >= 8) notes.remove(0);
            notes.add(message);
        }
    }
}
