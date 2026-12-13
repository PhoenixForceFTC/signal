package org.labs10100.signal;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * A haptic pattern, as defined by the SIGNAL pattern specification, version 1 (/spec/v1).
 *
 * <p>A pattern is a list of steps. Each step holds a power for each rumble motor for a number of
 * milliseconds. A step with both motors at 0 is a pause.
 *
 * <p>Patterns are immutable and always valid: the only ways to get one are {@link #builder(String)},
 * {@link PatternJson} and {@link Patterns}, and all of them check every rule.
 *
 * <pre>{@code
 * Pattern locked = Pattern.builder("Target locked")
 *         .step(1.0, 1.0, 120)
 *         .pause(80)
 *         .step(1.0, 1.0, 120)
 *         .build();
 * }</pre>
 */
public final class Pattern {
    /** The specification version this class implements. */
    public static final int VERSION = 1;

    private final String name;
    private final String description;
    private final List<Step> steps;
    private final int totalDurationMs;

    private Pattern(String name, String description, List<Step> steps) {
        this.name = name;
        this.description = description;
        this.steps = Collections.unmodifiableList(new ArrayList<>(steps));
        int total = 0;
        for (Step step : steps) total += step.durationMs;
        this.totalDurationMs = total;
    }

    /** Checks the rules and returns the pattern, or throws listing every problem. */
    static Pattern create(String name, String description, List<Step> steps) {
        List<String> problems = PatternRules.check(name, description, steps);
        if (!problems.isEmpty()) throw new PatternException(problems);
        return new Pattern(name, description, steps);
    }

    /** Starts a pattern made in code. The description starts empty. */
    public static Builder builder(String name) {
        return new Builder(name);
    }

    public int version() {
        return VERSION;
    }

    public String name() {
        return name;
    }

    /** May be empty, never null. */
    public String description() {
        return description;
    }

    /** The steps in playing order. The list cannot be changed. */
    public List<Step> steps() {
        return steps;
    }

    /** How long the whole pattern plays, in milliseconds. */
    public int totalDurationMs() {
        return totalDurationMs;
    }

    @Override
    public boolean equals(Object other) {
        if (this == other) return true;
        if (!(other instanceof Pattern)) return false;
        Pattern that = (Pattern) other;
        return name.equals(that.name) && description.equals(that.description) && steps.equals(that.steps);
    }

    @Override
    public int hashCode() {
        return 31 * (31 * name.hashCode() + description.hashCode()) + steps.hashCode();
    }

    @Override
    public String toString() {
        return "Pattern \"" + name + "\" (" + steps.size() + " steps, " + totalDurationMs + " ms)";
    }

    /** One step: a power for each motor, held for a whole number of milliseconds. */
    public static final class Step {
        private final double motor1;
        private final double motor2;
        private final int durationMs;

        Step(double motor1, double motor2, int durationMs) {
            this.motor1 = motor1;
            this.motor2 = motor2;
            this.durationMs = durationMs;
        }

        /** Power for rumble motor 1 (the FTC SDK's rumble1, the large motor), 0 to 1. */
        public double motor1() {
            return motor1;
        }

        /** Power for rumble motor 2 (the FTC SDK's rumble2, the small motor), 0 to 1. */
        public double motor2() {
            return motor2;
        }

        public int durationMs() {
            return durationMs;
        }

        /** True when both motors are off. */
        public boolean isPause() {
            return motor1 == 0 && motor2 == 0;
        }

        @Override
        public boolean equals(Object other) {
            if (this == other) return true;
            if (!(other instanceof Step)) return false;
            Step that = (Step) other;
            return Double.compare(motor1, that.motor1) == 0
                    && Double.compare(motor2, that.motor2) == 0
                    && durationMs == that.durationMs;
        }

        @Override
        public int hashCode() {
            long bits = 31 * Double.doubleToLongBits(motor1) + Double.doubleToLongBits(motor2);
            return 31 * (int) (bits ^ (bits >>> 32)) + durationMs;
        }

        @Override
        public String toString() {
            return "Step(" + motor1 + ", " + motor2 + ", " + durationMs + " ms)";
        }
    }

    /** Builds a pattern step by step. {@link #build()} checks every rule. */
    public static final class Builder {
        private final String name;
        private String description = "";
        private final List<Step> steps = new ArrayList<>();

        private Builder(String name) {
            this.name = name;
        }

        public Builder description(String description) {
            this.description = description;
            return this;
        }

        /**
         * Adds a step, exactly like the FTC SDK's {@code RumbleEffect.Builder.addStep}.
         *
         * @param motor1 power for motor 1, 0 to 1
         * @param motor2 power for motor 2, 0 to 1
         * @param durationMs 1 to 10000
         */
        public Builder step(double motor1, double motor2, int durationMs) {
            steps.add(new Step(motor1, motor2, durationMs));
            return this;
        }

        /** Adds a step with both motors at the same power. */
        public Builder pulse(double power, int durationMs) {
            return step(power, power, durationMs);
        }

        /** Adds a step with both motors off. */
        public Builder pause(int durationMs) {
            return step(0, 0, durationMs);
        }

        /** @throws PatternException listing every rule the pattern breaks */
        public Pattern build() {
            return create(name, description, steps);
        }
    }
}
