package org.labs10100.signal;

import static org.junit.Assert.assertTrue;

import org.junit.Test;

/**
 * A rough measurement of what SIGNAL adds to each robot loop. It runs on the computer that builds
 * the project, not on a Control Hub, so it only shows the order of magnitude. A Control Hub's
 * ARM processor and Android runtime are slower, garbage collection behaves differently, and real
 * loops also wait on hardware. The limit below is deliberately loose, so the test only fails if
 * something is badly wrong, such as an accidental loop over all past events.
 */
public class SchedulerTimingTest {
    private static final int EVENTS = 12;
    private static final int LOOPS = 200_000;

    @Test
    public void aLoopWithTwelveEventsOnTwoGamepadsIsCheap() {
        FakeClock clock = new FakeClock();
        SignalCore signal = new SignalCore(clock, new FakeOutput(), new FakeOutput());
        String[] names = new String[EVENTS];
        for (int i = 0; i < EVENTS; i++) {
            names[i] = "event" + i;
            signal.register(names[i], Patterns.ALL.get(i))
                    .priority(Priority.values()[i % Priority.values().length])
                    .cooldownMs(i * 50L);
        }

        run(signal, clock, names, LOOPS / 4); // Warm up the JIT compiler.
        long start = System.nanoTime();
        run(signal, clock, names, LOOPS);
        double microsPerLoop = (System.nanoTime() - start) / 1000.0 / LOOPS;

        System.out.printf("SIGNAL Core timing on this computer: %.2f microseconds per loop "
                + "(%d when() calls and one update(), 2 gamepads). Not measured on a Control Hub.%n", microsPerLoop, EVENTS);
        assertTrue("A loop took " + microsPerLoop + " microseconds", microsPerLoop < 100);
    }

    /** Conditions flip at different rates, so events fire, wait, interrupt and expire. */
    private static void run(SignalCore signal, FakeClock clock, String[] names, int loops) {
        for (int loop = 0; loop < loops; loop++) {
            clock.advanceMs(5);
            for (int i = 0; i < names.length; i++) {
                signal.when(names[i], (loop / (i + 3)) % 2 == 0);
            }
            signal.update();
        }
    }
}
