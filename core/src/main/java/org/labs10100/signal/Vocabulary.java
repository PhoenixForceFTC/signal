package org.labs10100.signal;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/**
 * A small tactile vocabulary for common FTC robot states, the same six patterns as
 * /spec/v1/vocabulary (a test checks this). Meanings, recommended priorities, triggers and likely
 * confusions are in docs/research/tactile-vocabulary.md.
 *
 * <p>Built for telling apart, not for variety: each pattern is a different rhythm of short taps
 * ("dots") and long pulses ("dashes"), and none relies on strength alone. Both motors play the
 * same power, except in {@link #INTAKE_JAMMED}, so controllers with one working motor still
 * get the rhythm.
 *
 * <p><b>Not yet validated.</b> No driver has been tested on these patterns, and none has been
 * felt on a physical FTC controller through SIGNAL Core. Haptic warnings never replace the
 * robot's own safety mechanisms.
 */
public final class Vocabulary {
    private Vocabulary() {}

    /** Dot dot. 260 ms. Suggested: NORMAL priority, rising edge of "holding an artifact". */
    public static final Pattern ACQUIRED = Pattern.builder("Acquired")
            .description("Dot dot: two short taps. An artifact is now held.")
            .pulse(1, 80).pause(100).pulse(1, 80)
            .build();

    /** Dash. 300 ms. Suggested: NORMAL priority, when an artifact leaves without a shot. */
    public static final Pattern RELEASED = Pattern.builder("Released")
            .description("Dash: one long pulse. An artifact left without a shot.")
            .pulse(1, 300)
            .build();

    /** Dot dash. 530 ms. Suggested: NORMAL priority, rising edge of "shooter ready". */
    public static final Pattern READY_TO_SHOOT = Pattern.builder("Ready to shoot")
            .description("Dot dash: a short tap, then a long pulse. The shooter is ready.")
            .pulse(1, 80).pause(100).pulse(1, 350)
            .build();

    /** Dot. 80 ms. Suggested: LOW priority, once per completed shot. */
    public static final Pattern SHOT_FIRED = Pattern.builder("Shot fired")
            .description("Dot: one short tap. A shot was completed.")
            .pulse(1, 80)
            .build();

    /** Left-right stutter, then a buzz. 700 ms. Suggested: HIGH priority, rising edge of "jammed". */
    public static final Pattern INTAKE_JAMMED = Pattern.builder("Intake jammed")
            .description("Fast left-right stutter, then a long buzz. The intake is stuck.")
            .step(1, 0, 50).step(0, 1, 50).step(1, 0, 50).step(0, 1, 50).step(1, 0, 50).step(0, 1, 50)
            .pulse(1, 400)
            .build();

    /** Dash dash dash. 1300 ms. Suggested: CRITICAL priority, rising edge of "fault". */
    public static final Pattern MECHANISM_FAULT = Pattern.builder("Mechanism fault")
            .description("Dash dash dash: three long pulses. Check the robot.")
            .pulse(1, 300).pause(200).pulse(1, 300).pause(200).pulse(1, 300)
            .build();

    /** All six, in the order of /spec/v1/vocabulary. The list cannot be changed. */
    public static final List<Pattern> ALL = Collections.unmodifiableList(Arrays.asList(
            ACQUIRED, RELEASED, READY_TO_SHOOT, SHOT_FIRED, INTAKE_JAMMED, MECHANISM_FAULT));
}
