package org.labs10100.signal;

/**
 * A named event and the feedback it plays. Made by {@link SignalCore#register}, then configured
 * with the methods below, which can be chained:
 *
 * <pre>{@code
 * signal.register("jammed", Patterns.MECHANISM_JAMMED)
 *         .priority(Priority.HIGH)
 *         .cooldownMs(2000);
 * }</pre>
 */
public final class Event {
    private final String name;
    private final Pattern pattern;
    private final int outputCount;
    private Priority priority = Priority.NORMAL;
    private long cooldownMs = 0;
    private Trigger trigger = Trigger.RISING;
    private boolean[] outputs;

    // Edge detection state for when().
    private boolean observed;
    private boolean lastValue;

    // Which update() cycle when() and trigger() were last called in. Kept by SignalCore.
    long whenCycle = NEVER;
    long triggerCycle = NEVER;
    static final long NEVER = Long.MIN_VALUE;

    Event(String name, Pattern pattern, int outputCount) {
        this.name = name;
        this.pattern = pattern;
        this.outputCount = outputCount;
        this.outputs = new boolean[outputCount];
        java.util.Arrays.fill(outputs, true);
    }

    /** Higher priorities interrupt lower ones. Default {@link Priority#NORMAL}. */
    public Event priority(Priority priority) {
        if (priority == null) throw new IllegalArgumentException("Priority cannot be null.");
        this.priority = priority;
        return this;
    }

    /**
     * The shortest time between two starts of this event's feedback, in milliseconds.
     * Triggers during the cooldown are dropped. Default 0: no cooldown.
     */
    public Event cooldownMs(long cooldownMs) {
        if (cooldownMs < 0) throw new IllegalArgumentException("Cooldown cannot be negative: " + cooldownMs + " ms.");
        this.cooldownMs = cooldownMs;
        return this;
    }

    /** Which change in the condition given to when() fires this event. Default {@link Trigger#RISING}. */
    public Event on(Trigger trigger) {
        if (trigger == null) throw new IllegalArgumentException("Trigger cannot be null.");
        this.trigger = trigger;
        return this;
    }

    /**
     * Which gamepads play this event, numbered in the order they were passed to the constructor:
     * 1 is the first, 2 the second. Default: all of them.
     */
    public Event gamepads(int... numbers) {
        if (numbers.length == 0) throw new IllegalArgumentException("Name at least one gamepad.");
        boolean[] chosen = new boolean[outputCount];
        for (int number : numbers) {
            if (number < 1 || number > outputCount) {
                throw new IllegalArgumentException("Gamepad " + number + " does not exist. This Signal has "
                        + outputCount + " gamepad" + (outputCount == 1 ? "" : "s") + ", numbered from 1.");
            }
            chosen[number - 1] = true;
        }
        outputs = chosen;
        return this;
    }

    public String name() {
        return name;
    }

    public Pattern pattern() {
        return pattern;
    }

    public Priority getPriority() {
        return priority;
    }

    public long getCooldownMs() {
        return cooldownMs;
    }

    public Trigger getTrigger() {
        return trigger;
    }

    /** True when this event plays on the given gamepad (1 or 2). */
    public boolean playsOn(int gamepad) {
        return gamepad >= 1 && gamepad <= outputCount && outputs[gamepad - 1];
    }

    /**
     * Takes this loop's value of the condition and returns true if it fires the event.
     * The first value ever seen, and the first after {@link #forget()}, only sets the starting
     * point: a condition that is already true when watching starts does not fire.
     */
    boolean observe(boolean value) {
        if (!observed) {
            observed = true;
            lastValue = value;
            return false;
        }
        boolean fires;
        switch (trigger) {
            case FALLING: fires = lastValue && !value; break;
            case CHANGE: fires = lastValue != value; break;
            default: fires = !lastValue && value; break;
        }
        lastValue = value;
        return fires;
    }

    /** Forgets the condition's last value, so the next one is a new starting point. */
    void forget() {
        observed = false;
        whenCycle = NEVER;
        triggerCycle = NEVER;
    }

    @Override
    public String toString() {
        return "\"" + name + "\"";
    }
}
