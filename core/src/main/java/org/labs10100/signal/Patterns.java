package org.labs10100.signal;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/**
 * The built-in patterns: the same twelve presets as SIGNAL Studio, with the same steps.
 * A test checks each one against /spec/v1/presets, which Studio is also tested against.
 *
 * <p>No two share a rhythm, because drivers tell "how many and how long" apart far more reliably
 * than "how strong". None has been tuned on a physical controller yet.
 */
public final class Patterns {
    private Patterns() {}

    // Taps

    /** One quick tap. 80 ms. */
    public static final Pattern SHORT_TAP = Pattern.builder("Short tap")
            .description("One quick tap.")
            .pulse(1, 80)
            .build();

    /** Two quick taps. 250 ms. */
    public static final Pattern DOUBLE_TAP = Pattern.builder("Double tap")
            .description("Two quick taps.")
            .pulse(1, 80).pause(90).pulse(1, 80)
            .build();

    /** Three quick taps. 420 ms. */
    public static final Pattern TRIPLE_TAP = Pattern.builder("Triple tap")
            .description("Three quick taps.")
            .pulse(1, 80).pause(90).pulse(1, 80).pause(90).pulse(1, 80)
            .build();

    // Status

    /** A light tap, then a firm one. 390 ms. A good "done" or "success". */
    public static final Pattern ACTION_COMPLETED = Pattern.builder("Action completed")
            .description("A light tap, then a firm one. Rises, like a nod.")
            .pulse(0.5, 100).pause(70).pulse(1, 220)
            .build();

    /** A long hit, then two fading taps. 740 ms. */
    public static final Pattern ACTION_FAILED = Pattern.builder("Action failed")
            .description("A long hit, then two fading taps. Falls, like a shrug.")
            .pulse(1, 300).pause(100).pulse(0.6, 120).pause(100).pulse(0.3, 120)
            .build();

    /** Three slow, even pulses. 1400 ms. A good warning. */
    public static final Pattern ATTENTION_REQUIRED = Pattern.builder("Attention required")
            .description("Three slow, even pulses. Look at the robot.")
            .pulse(0.7, 300).pause(250).pulse(0.7, 300).pause(250).pulse(0.7, 300)
            .build();

    // Mechanisms

    /** Swells and ends firm. 320 ms. */
    public static final Pattern OBJECT_ACQUIRED = Pattern.builder("Object acquired")
            .description("Swells without a gap and ends firm, like a grip closing.")
            .pulse(0.3, 70).pulse(0.6, 70).pulse(1, 180)
            .build();

    /** Starts firm and fades. 300 ms. */
    public static final Pattern OBJECT_RELEASED = Pattern.builder("Object released")
            .description("Starts firm and fades without a gap, like a grip opening.")
            .pulse(1, 120).pulse(0.6, 90).pulse(0.3, 90)
            .build();

    /** A light hum on motor 2, then one hard hit. 550 ms. */
    public static final Pattern SHOOTER_READY = Pattern.builder("Shooter ready")
            .description("A light hum on motor 2, then one hard hit on both.")
            .step(0, 0.4, 350).pause(60).pulse(1, 140)
            .build();

    /** A left-right stutter, then a long buzz. 820 ms. */
    public static final Pattern MECHANISM_JAMMED = Pattern.builder("Mechanism jammed")
            .description("Rapid left-right stutter, then a long buzz. Something is stuck.")
            .step(1, 0, 60).step(0, 1, 60).step(1, 0, 60).step(0, 1, 60).pause(80).pulse(1, 500)
            .build();

    // Rhythms

    /** Two lub-dub beats. 910 ms. */
    public static final Pattern HEARTBEAT = Pattern.builder("Heartbeat")
            .description("Two lub-dub beats.")
            .pulse(0.9, 80).pause(70).pulse(0.5, 80).pause(450).pulse(0.9, 80).pause(70).pulse(0.5, 80)
            .build();

    /** Builds in three steps, then holds. 1100 ms. */
    public static final Pattern ENDGAME = Pattern.builder("Endgame")
            .description("Builds in three steps, then holds. Time is running out.")
            .pulse(0.3, 250).pulse(0.6, 250).pulse(1, 600)
            .build();

    /** All of them, in Studio's order. The list cannot be changed. */
    public static final List<Pattern> ALL = Collections.unmodifiableList(Arrays.asList(
            SHORT_TAP, DOUBLE_TAP, TRIPLE_TAP,
            ACTION_COMPLETED, ACTION_FAILED, ATTENTION_REQUIRED,
            OBJECT_ACQUIRED, OBJECT_RELEASED, SHOOTER_READY, MECHANISM_JAMMED,
            HEARTBEAT, ENDGAME));
}
