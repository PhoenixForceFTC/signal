package org.labs10100.signal;

import static java.util.Arrays.asList;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.Collections;

import org.junit.Test;

public class RecentLogTest {
    private final FakeClock clock = new FakeClock();

    @Test
    public void keepsOnlyTheNewestLinesWithTheirTimes() {
        RecentLog log = new RecentLog(3, clock);
        assertEquals(Collections.emptyList(), log.lines());
        assertNull(log.newest());
        for (int i = 1; i <= 5; i++) {
            clock.advanceMs(10);
            log.log("line " + i);
        }
        assertEquals(asList("+30 ms line 3", "+40 ms line 4", "+50 ms line 5"), log.lines());
        assertEquals("+50 ms line 5", log.newest());
        assertEquals(5, log.total());
        assertEquals(3, log.capacity());
    }

    @Test
    public void clearForgetsLinesButNotTheCount() {
        RecentLog log = new RecentLog(2, clock);
        log.log("a");
        log.log("b");
        log.clear();
        assertEquals(Collections.emptyList(), log.lines());
        log.log("c");
        assertEquals(asList("+0 ms c"), log.lines());
        assertEquals(3, log.total());
    }

    @Test
    public void memoryStaysBoundedWhenSomethingLogsEveryLoop() {
        RecentLog log = new RecentLog(8, clock);
        for (int i = 0; i < 100_000; i++) log.log("x");
        assertEquals(8, log.lines().size());
        assertEquals(100_000, log.total());
    }

    @Test(expected = IllegalArgumentException.class)
    public void refusesAZeroCapacity() {
        new RecentLog(0, clock);
    }

    /** What the hardware validation OpMode shows: each request, and what happened to it. */
    @Test
    public void recordsTheSchedulersDecisions() {
        FakeOutput pad = new FakeOutput();
        SignalCore signal = new SignalCore(clock, pad);
        RecentLog log = new RecentLog(10, clock);
        signal.setLog(log);
        Event low = signal.register("background", Patterns.HEARTBEAT).priority(Priority.LOW);
        Event warning = signal.register("warning", Patterns.ATTENTION_REQUIRED).priority(Priority.CRITICAL);
        signal.trigger(low);
        signal.update();
        clock.advanceMs(100);
        signal.trigger(warning);
        signal.update();
        assertEquals(asList(
                "+0 ms Gamepad 1: queued \"background\" (LOW).",
                "+0 ms Gamepad 1: playing \"background\" (Heartbeat).",
                "+100 ms Gamepad 1: queued \"warning\" (CRITICAL).",
                "+100 ms Gamepad 1: \"warning\" interrupts \"background\".",
                "+100 ms Gamepad 1: playing \"warning\" (Attention required)."), log.lines());
        assertTrue(signal.problems().isEmpty());
    }
}
