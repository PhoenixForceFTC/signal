package org.labs10100.signal;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Decides what one output plays and when. Each gamepad has its own scheduler, so nothing on one
 * gamepad affects the other.
 *
 * <p>The rules, applied in this order:
 *
 * <ol>
 *   <li><b>Duplicates:</b> a request for the event that is playing or already waiting is dropped.
 *   <li><b>Cooldown:</b> a request within the event's cooldown, counted from its last start, is dropped.
 *   <li><b>Waiting:</b> accepted requests wait in a short list, highest priority first, and first come
 *       first served within a priority. The list holds at most {@link #MAX_WAITING}; when it is full,
 *       the lowest-priority, newest request is dropped.
 *   <li><b>Starting</b> happens only in {@link #update}: the first waiting request starts if nothing is
 *       playing and the gap after the last pattern has passed, or if it has a higher priority than
 *       what is playing, which it then interrupts at once. Equal and lower priorities never interrupt.
 *       The gap keeps two patterns from running together into one the driver cannot read; a higher
 *       priority than the last pattern does not wait for it, as it could have interrupted.
 *   <li><b>Staleness:</b> a request still waiting after the maximum delay is dropped. Late feedback is
 *       worse than none: the driver would link it to the wrong moment.
 * </ol>
 *
 * <p>No threads, no sleeping, no waiting: every method returns at once. Time comes from the caller.
 * Errors from the output are caught and reported, never thrown into the robot loop.
 */
final class FeedbackScheduler {
    /** More than enough for real use. Bounded so a bug that triggers every loop cannot grow memory. */
    static final int MAX_WAITING = 8;

    /** What happened to a request. */
    enum Outcome { ACCEPTED, DUPLICATE, COOLDOWN, FULL, CLOSED }

    private static final class Request {
        final Event event;
        final long requestedAt;

        Request(Event event, long requestedAt) {
            this.event = event;
            this.requestedAt = requestedAt;
        }
    }

    private final HapticOutput output;
    private final String label;
    private final Reporter reporter;
    private final List<Request> waiting = new ArrayList<>(MAX_WAITING);
    private final Map<Event, Long> lastStarts = new HashMap<>();
    private Event playing;
    /** The event started most recently, playing or not. Null at first and after cancel(). */
    private Event lastStarted;
    /** When the last pattern started ends, or ended. */
    private long playingEndsAt;

    FeedbackScheduler(HapticOutput output, String label, Reporter reporter) {
        this.output = output;
        this.label = label;
        this.reporter = reporter;
    }

    /** Asks for an event's feedback. Never touches the hardware: {@link #update} does that. */
    Outcome request(Event event, long now) {
        if (event == playing(now) || isWaiting(event)) return drop(event, Outcome.DUPLICATE, "it is already playing or waiting");

        Long lastStart = lastStarts.get(event);
        if (lastStart != null && now - lastStart < nanos(event.getCooldownMs())) {
            return drop(event, Outcome.COOLDOWN, "its cooldown has not passed");
        }

        if (waiting.size() >= MAX_WAITING) {
            Request last = waiting.get(waiting.size() - 1); // The lowest priority, newest.
            if (last.event.getPriority().compareTo(event.getPriority()) >= 0) {
                return drop(event, Outcome.FULL, "too many events are waiting");
            }
            waiting.remove(waiting.size() - 1);
            drop(last.event, Outcome.FULL, "too many events are waiting");
        }

        // After every request of the same or higher priority: first come, first served.
        int index = 0;
        while (index < waiting.size() && waiting.get(index).event.getPriority().compareTo(event.getPriority()) >= 0) {
            index++;
        }
        waiting.add(index, new Request(event, now));
        // Logged so diagnostics can show every request, not only the ones that started or were dropped.
        if (reporter.logging()) reporter.log(label + ": queued " + event + " (" + event.getPriority() + ").");
        return Outcome.ACCEPTED;
    }

    /** Finishes, drops and starts feedback as needed. Call once per loop. */
    void update(long now, long maxDelayNanos, long gapNanos) {
        if (playing != null && now - playingEndsAt >= 0) playing = null;

        for (int i = waiting.size() - 1; i >= 0; i--) {
            Request request = waiting.get(i);
            if (now - request.requestedAt > maxDelayNanos) {
                waiting.remove(i);
                drop(request.event, null, "it waited too long and would be out of date");
            }
        }

        if (waiting.isEmpty()) return;
        Event next = waiting.get(0).event;
        if (playing == null) {
            // The gap only holds back what could not have interrupted the last pattern.
            if (lastStarted == null
                    || now - (playingEndsAt + gapNanos) >= 0
                    || next.getPriority().compareTo(lastStarted.getPriority()) > 0) {
                start(next, now);
            }
        } else if (next.getPriority().compareTo(playing.getPriority()) > 0) {
            if (reporter.logging()) reporter.log(label + ": " + next + " interrupts " + playing + ".");
            start(next, now);
        }
    }

    private void start(Event event, long now) {
        waiting.remove(0);
        try {
            output.play(event.pattern());
        } catch (RuntimeException e) {
            // What the gamepad is doing is unknown now, so what SIGNAL thinks is playing is kept.
            reporter.problem(label + " could not play " + event + ": " + e + ".");
            return;
        }
        playing = event;
        lastStarted = event;
        playingEndsAt = now + event.pattern().totalDurationMs() * 1_000_000L;
        lastStarts.put(event, now);
        if (reporter.logging()) reporter.log(label + ": playing " + event + " (" + event.pattern().name() + ").");
    }

    /** Stops what is playing and drops everything waiting. Cooldowns are kept. */
    void cancel() {
        boolean wasPlaying = playing != null;
        playing = null;
        lastStarted = null;
        waiting.clear();
        if (wasPlaying) stopOutput();
    }

    /** Cancels, and forgets every cooldown. */
    void reset() {
        cancel();
        lastStarts.clear();
    }

    /** Stops the output whether or not SIGNAL thinks it is playing. For the end of an OpMode. */
    void silence() {
        reset();
        stopOutput();
    }

    private void stopOutput() {
        try {
            output.stop();
        } catch (RuntimeException e) {
            reporter.problem(label + " could not stop: " + e + ".");
        }
    }

    /**
     * The event SIGNAL started most recently and whose pattern has not reached its end, or null.
     * This is SIGNAL's own timing. The controller does not report what it actually played.
     */
    Event playing(long now) {
        return playing != null && now - playingEndsAt < 0 ? playing : null;
    }

    int waitingCount() {
        return waiting.size();
    }

    /**
     * Milliseconds to nanoseconds. Very large values, such as Long.MAX_VALUE for "never again",
     * stay very large instead of overflowing into negative numbers.
     */
    static long nanos(long ms) {
        return ms >= Long.MAX_VALUE / 1_000_000L ? Long.MAX_VALUE : ms * 1_000_000L;
    }

    private boolean isWaiting(Event event) {
        for (Request request : waiting) {
            if (request.event == event) return true;
        }
        return false;
    }

    private Outcome drop(Event event, Outcome outcome, String reason) {
        if (reporter.logging()) reporter.log(label + ": dropped " + event + " because " + reason + ".");
        return outcome;
    }
}
