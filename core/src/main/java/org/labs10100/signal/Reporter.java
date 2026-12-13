package org.labs10100.signal;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Where SIGNAL reports what it decides (the optional log) and mistakes it finds (problems).
 *
 * <p>In the robot loop SIGNAL never throws: a crash would stop the OpMode, which is far worse
 * than a missing rumble. Mistakes such as an unknown event name are recorded here instead, shown
 * by {@link SignalCore#status()}, and sent to the log.
 */
final class Reporter {
    /** Enough to show what is wrong. Bounded so a mistake made every loop cannot grow memory. */
    static final int MAX_PROBLEMS = 8;

    private final List<String> problems = new ArrayList<>();
    private final SignalLog problemSink;
    private SignalLog log;

    /** @param problemSink also told about each new problem; must not throw */
    Reporter(SignalLog problemSink) {
        this.problemSink = problemSink;
    }

    void setLog(SignalLog log) {
        this.log = log;
    }

    /** True when a log is set. Check it before building a message, to avoid making text for nothing. */
    boolean logging() {
        return log != null;
    }

    void log(String message) {
        if (log == null) return;
        try {
            log.log(message);
        } catch (RuntimeException e) {
            log = null; // A broken log must not break the robot loop, or report itself forever.
            problem("The log threw " + e + " and was turned off.");
        }
    }

    /**
     * Records a mistake once, however often it happens. After {@link #MAX_PROBLEMS} different
     * ones, new problems are ignored: those are enough to start fixing.
     */
    void problem(String message) {
        if (problems.size() >= MAX_PROBLEMS || problems.contains(message)) return;
        problems.add(message);
        try {
            problemSink.log(message);
        } catch (RuntimeException ignored) {
            // Reporting must never be the thing that crashes the OpMode.
        }
        log("Problem: " + message);
    }

    List<String> problems() {
        return Collections.unmodifiableList(problems);
    }
}
