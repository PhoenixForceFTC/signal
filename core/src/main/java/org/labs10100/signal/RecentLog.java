package org.labs10100.signal;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * A log that keeps only the most recent lines, for showing SIGNAL's decisions on telemetry.
 * Memory use is fixed: once full, each new line replaces the oldest.
 *
 * <pre>{@code
 * RecentLog recent = new RecentLog(8);
 * signal.setLog(recent);
 * // In the loop, for diagnostics:
 * for (String line : recent.lines()) telemetry.addLine(line);
 * }</pre>
 *
 * <p>Each line starts with the time since this log was made, such as {@code "+1520 ms "}. Times
 * come from the robot's clock when SIGNAL decides, not from the controller: they say when
 * SIGNAL sent a pattern to the SDK, not when the controller vibrated.
 *
 * <p>Use it from the OpMode's thread only, like {@link SignalCore}.
 */
public final class RecentLog implements SignalLog {
    private final Clock clock;
    private final long startNanos;
    private final String[] lines;
    /** Where the next line goes. */
    private int next;
    private int size;
    private long total;

    /** @param capacity how many lines to keep, 1 to 1000 */
    public RecentLog(int capacity) {
        this(capacity, Clock.SYSTEM);
    }

    /** @param clock the time source; tests pass a fake one */
    public RecentLog(int capacity, Clock clock) {
        if (capacity < 1 || capacity > 1000) throw new IllegalArgumentException("Capacity must be 1 to 1000, not " + capacity + ".");
        if (clock == null) throw new IllegalArgumentException("Clock cannot be null.");
        this.clock = clock;
        this.startNanos = clock.nanoTime();
        this.lines = new String[capacity];
    }

    @Override
    public void log(String message) {
        long ms = (clock.nanoTime() - startNanos) / 1_000_000L;
        lines[next] = "+" + ms + " ms " + message;
        next = (next + 1) % lines.length;
        if (size < lines.length) size++;
        total++;
    }

    /** The kept lines, oldest first. A new list each call, so not for tight loops. */
    public List<String> lines() {
        List<String> result = new ArrayList<>(size);
        int first = (next - size + lines.length) % lines.length;
        for (int i = 0; i < size; i++) result.add(lines[(first + i) % lines.length]);
        return Collections.unmodifiableList(result);
    }

    /** The newest line, or null if nothing has been logged since the last {@link #clear()}. */
    public String newest() {
        return size == 0 ? null : lines[(next - 1 + lines.length) % lines.length];
    }

    /** How many lines were logged in all, including those no longer kept. */
    public long total() {
        return total;
    }

    /** How many lines this log keeps. */
    public int capacity() {
        return lines.length;
    }

    /** Forgets the kept lines. The total and the start time are kept. */
    public void clear() {
        java.util.Arrays.fill(lines, null);
        next = 0;
        size = 0;
    }
}
