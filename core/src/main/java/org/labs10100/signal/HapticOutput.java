package org.labs10100.signal;

/**
 * Something that can play patterns, such as one FTC gamepad. This small interface keeps the
 * scheduling logic free of the FTC SDK, so it can be tested on any computer with fake outputs.
 *
 * <p>Both methods must return at once. Never block or sleep here: they run in the robot loop.
 */
public interface HapticOutput {
    /** Starts playing the pattern, replacing whatever this output is playing. */
    void play(Pattern pattern);

    /** Stops whatever this output is playing. */
    void stop();
}
