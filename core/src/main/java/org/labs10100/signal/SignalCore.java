package org.labs10100.signal;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * SIGNAL Core: plays the right pattern when something happens on the robot.
 *
 * <p>FTC teams use {@code org.labs10100.signal.ftc.Signal}, which is this class connected to
 * gamepads. This class has no FTC dependency, so it can be tested on any computer.
 *
 * <pre>{@code
 * // In init:
 * Event acquired = signal.register("acquired", Patterns.DOUBLE_TAP);
 * Event jammed = signal.register("jammed", Patterns.MECHANISM_JAMMED).priority(Priority.HIGH);
 *
 * // In the loop:
 * signal.when(acquired, intake.hasGamePiece());
 * signal.when(jammed, intake.isJammed());
 * signal.update();
 *
 * // When the OpMode stops:
 * signal.shutdown();
 * }</pre>
 *
 * <p>Events can also be named by text, {@code signal.when("acquired", ...)}, which is shorter but
 * lets a typo through the compiler.
 *
 * <p><b>Two kinds of method.</b> Setting up ({@link #register}, {@link #event}, the setters) throws
 * on a mistake, so it is found the first time the OpMode initializes. Methods used in the loop
 * never throw: a crash would stop the OpMode mid-match, which is worse than a missing rumble.
 * Their mistakes are recorded in {@link #problems()} and shown by {@link #status()}.
 *
 * <p>Use it from the OpMode's thread only. Nothing here blocks, sleeps or starts a thread.
 */
public class SignalCore {
    /** How long a request may wait for its turn before it is dropped as out of date. */
    public static final long DEFAULT_MAX_DELAY_MS = 500;

    /**
     * Quiet time between one pattern ending and the next starting, so two patterns do not run
     * together. A first guess: it has not been tuned on a physical controller.
     */
    public static final long DEFAULT_GAP_MS = 100;

    private final Clock clock;
    private final Reporter reporter;
    private final List<FeedbackScheduler> schedulers = new ArrayList<>();
    private final Map<String, Event> events = new LinkedHashMap<>();
    private long maxDelayNanos = FeedbackScheduler.nanos(DEFAULT_MAX_DELAY_MS);
    private long gapNanos = FeedbackScheduler.nanos(DEFAULT_GAP_MS);
    /** Counts update() calls, so when() and trigger() know which loop they are in. */
    private long cycle;
    private boolean shutDown;

    /** @param outputs one or more outputs, numbered from 1 in this order */
    public SignalCore(HapticOutput... outputs) {
        this(Clock.SYSTEM, outputs);
    }

    /** @param clock the time source; tests pass a fake one */
    public SignalCore(Clock clock, HapticOutput... outputs) {
        if (clock == null) throw new IllegalArgumentException("Clock cannot be null.");
        if (outputs == null || outputs.length == 0) throw new IllegalArgumentException("Give at least one gamepad.");
        this.clock = clock;
        this.reporter = new Reporter(new SignalLog() {
            @Override
            public void log(String message) {
                problemFound(message);
            }
        });
        for (int i = 0; i < outputs.length; i++) {
            if (outputs[i] == null) throw new IllegalArgumentException("Gamepad " + (i + 1) + " is null.");
            schedulers.add(new FeedbackScheduler(outputs[i], "Gamepad " + (i + 1), reporter));
        }
    }

    /**
     * Gives an event a name and a pattern. Do this once, in init. Returns the event, so its
     * priority, cooldown, trigger and gamepads can be set, and so it can be passed to
     * {@link #when(Event, boolean)} without retyping the name.
     *
     * @throws IllegalArgumentException if the name is empty or already registered, or the pattern is null
     */
    public Event register(String name, Pattern pattern) {
        if (name == null || name.trim().isEmpty()) throw new IllegalArgumentException("An event needs a name.");
        if (pattern == null) throw new IllegalArgumentException("Event \"" + name + "\" needs a pattern, not null.");
        if (events.containsKey(name)) throw new IllegalArgumentException("Event \"" + name + "\" is already registered.");
        Event event = new Event(name, pattern, schedulers.size());
        events.put(name, event);
        return event;
    }

    /**
     * Watches a condition. Call it once per loop with the condition's current value. The event
     * fires once when the condition changes as its trigger says (by default, false to true). A
     * condition that stays true does not fire again, and one that is already true the first time
     * it is seen does not fire at all.
     *
     * <p>Only the first call per event before each {@link #update()} counts. A second call, for
     * example with a second sensor, is reported as a problem and ignored: alternating values
     * would otherwise fire the event over and over. Combine the conditions instead:
     * {@code signal.when(acquired, left.has() || right.has())}.
     */
    public void when(Event event, boolean condition) {
        if (shutDown || !owns(event, "when")) return;
        if (event.whenCycle == cycle) {
            reporter.problem("when(" + event + ") was called more than once before update(). Only the first "
                    + "value each loop is used. Combine the conditions with || or give each its own event.");
            return;
        }
        event.whenCycle = cycle;
        if (event.observe(condition)) request(event);
    }

    /** {@link #when(Event, boolean)} by name. An unknown name is reported as a problem. */
    public void when(String name, boolean condition) {
        Event event = find(name, "when");
        if (event != null) when(event, condition);
    }

    /**
     * Fires an event now, whatever its trigger. For things that are already events, such as a
     * state machine entering a state.
     *
     * <p>Calls in back-to-back loops count as one: only the first fires, until a loop passes
     * without a call. So {@code if (holding) signal.trigger(acquired);} plays once, not every
     * time the pattern ends. For conditions, {@link #when(Event, boolean)} is clearer.
     */
    public void trigger(Event event) {
        if (shutDown || !owns(event, "trigger")) return;
        boolean continuing = event.triggerCycle == cycle || event.triggerCycle == cycle - 1;
        event.triggerCycle = cycle;
        if (!continuing) {
            request(event);
        } else if (reporter.logging()) {
            reporter.log("Ignored trigger(" + event + "): it was also triggered in the previous loop.");
        }
    }

    /** {@link #trigger(Event)} by name. An unknown name is reported as a problem. */
    public void trigger(String name) {
        Event event = find(name, "trigger");
        if (event != null) trigger(event);
    }

    /**
     * Starts, finishes and drops feedback. Call once per loop, after when() and trigger().
     * Feedback only ever starts here, so a whole loop's events are compared by priority first.
     */
    public void update() {
        if (shutDown) return;
        long now = clock.nanoTime();
        for (FeedbackScheduler scheduler : schedulers) scheduler.update(now, maxDelayNanos, gapNanos);
        cycle++;
    }

    /** Stops what is playing on every gamepad and drops what is waiting. Watching continues. */
    public void cancel() {
        for (FeedbackScheduler scheduler : schedulers) scheduler.cancel();
    }

    /**
     * Cancels, forgets cooldowns, and forgets every condition's last value, so the next value
     * passed to when() is a new starting point and does not fire. Problems are kept.
     */
    public void reset() {
        for (FeedbackScheduler scheduler : schedulers) scheduler.reset();
        for (Event event : events.values()) event.forget();
    }

    /**
     * Stops all rumble and ignores every later call except status(). Call it when the OpMode
     * stops. Safe to call more than once.
     */
    public void shutdown() {
        if (shutDown) return;
        reset();
        for (FeedbackScheduler scheduler : schedulers) scheduler.silence();
        shutDown = true;
    }

    /**
     * How long a triggered event may wait for its turn (for example behind a warning) before it
     * is dropped as out of date. Default {@value #DEFAULT_MAX_DELAY_MS} ms.
     */
    public void setMaxDelayMs(long maxDelayMs) {
        if (maxDelayMs < 0) throw new IllegalArgumentException("Maximum delay cannot be negative.");
        this.maxDelayNanos = FeedbackScheduler.nanos(maxDelayMs);
    }

    /**
     * Quiet time after a pattern ends before the next one starts. Interruptions by a higher
     * priority do not wait for it. Default {@value #DEFAULT_GAP_MS} ms; 0 for none.
     */
    public void setGapMs(long gapMs) {
        if (gapMs < 0) throw new IllegalArgumentException("Gap cannot be negative.");
        this.gapNanos = FeedbackScheduler.nanos(gapMs);
    }

    /** Sends a line for every decision to the log, or null to turn logging off. */
    public void setLog(SignalLog log) {
        reporter.setLog(log);
    }

    /**
     * The registered event with this name, to read or change its settings in init.
     *
     * @throws IllegalArgumentException if no event has this name
     */
    public Event event(String name) {
        Event event = events.get(name);
        if (event == null) throw new IllegalArgumentException(unknownName(name));
        return event;
    }

    /** Every registered event, in the order registered. */
    public Map<String, Event> events() {
        return Collections.unmodifiableMap(events);
    }

    /** How many gamepads this Signal drives. */
    public int gamepadCount() {
        return schedulers.size();
    }

    /**
     * Mistakes found while running, such as an unknown event name, each listed once. Empty when
     * all is well. {@link #status()} shows them too.
     */
    public List<String> problems() {
        return reporter.problems();
    }

    /**
     * The name of the event playing on a gamepad (1 or 2), or null. This is SIGNAL's own
     * timing: the controller does not report what it physically did. A gamepad number that does
     * not exist gives null and is reported as a problem.
     */
    public String playing(int gamepad) {
        FeedbackScheduler scheduler = scheduler(gamepad);
        if (scheduler == null) return null;
        Event event = scheduler.playing(clock.nanoTime());
        return event == null ? null : event.name();
    }

    /** How many events are waiting for their turn on a gamepad (1 or 2). */
    public int waiting(int gamepad) {
        FeedbackScheduler scheduler = scheduler(gamepad);
        return scheduler == null ? 0 : scheduler.waitingCount();
    }

    /**
     * One line per gamepad for telemetry, then one line per problem. Builds new text, so it is
     * not meant for tight loops.
     */
    public String status() {
        StringBuilder text = new StringBuilder();
        for (int i = 1; i <= schedulers.size(); i++) {
            if (i > 1) text.append('\n');
            String playing = playing(i);
            text.append("Gamepad ").append(i).append(": ")
                    .append(shutDown ? "stopped" : playing == null ? "quiet" : "playing " + playing);
            int waiting = waiting(i);
            if (waiting > 0) text.append(", ").append(waiting).append(" waiting");
        }
        for (String problem : reporter.problems()) text.append("\nProblem: ").append(problem);
        return text.toString();
    }

    /**
     * Called once for each new problem. Does nothing here; the FTC {@code Signal} writes it to the
     * Robot Controller log. Must not block.
     */
    protected void problemFound(String problem) {}

    private void request(Event event) {
        long now = clock.nanoTime();
        for (int i = 0; i < schedulers.size(); i++) {
            if (event.playsOn(i + 1)) schedulers.get(i).request(event, now);
        }
    }

    /** The event with this name, or null after reporting the problem. */
    private Event find(String name, String method) {
        Event event = events.get(name);
        if (event == null && !shutDown) reporter.problem(method + "(): " + unknownName(name));
        return event;
    }

    /** True if the event was registered here, otherwise false after reporting the problem. */
    private boolean owns(Event event, String method) {
        if (event != null && events.get(event.name()) == event) return true;
        reporter.problem(method + "(): " + (event == null ? "the event is null. Was it registered?"
                : "event " + event + " was registered with a different Signal."));
        return false;
    }

    private String unknownName(String name) {
        return "No event named \"" + name + "\". Register it first: signal.register(\"" + name
                + "\", pattern). Registered: " + events.keySet() + ".";
    }

    /** The scheduler for a gamepad numbered from 1, or null after reporting the problem. */
    private FeedbackScheduler scheduler(int gamepad) {
        if (gamepad < 1 || gamepad > schedulers.size()) {
            reporter.problem("Gamepad " + gamepad + " does not exist. This Signal has " + schedulers.size() + ".");
            return null;
        }
        return schedulers.get(gamepad - 1);
    }
}
