package org.labs10100.signal;

import static java.util.Arrays.asList;
import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.Collections;

import org.firstinspires.ftc.teamcode.DaisyFeedback;
import org.firstinspires.ftc.teamcode.DaisyRobotState;
import org.junit.Test;

/** The DAISY integration example (/examples/daisy), with a fake clock, fake gamepads and fake state. */
public class DaisyFeedbackTest {
    private final FakeClock clock = new FakeClock();
    private final FakeOutput driver = new FakeOutput();
    private final FakeOutput operator = new FakeOutput();
    private final State state = new State();

    /** Robot state a test sets directly. */
    static final class State implements DaisyRobotState {
        boolean holding, firing, ready, jammed, fault;
        int shots;
        RuntimeException failure;

        private void check() {
            if (failure != null) throw failure;
        }

        @Override public boolean holdingArtifact() { check(); return holding; }
        @Override public boolean shooterReady() { return ready; }
        @Override public boolean shooterFiring() { return firing; }
        @Override public int shotsCompleted() { return shots; }
        @Override public boolean intakeJammed() { return jammed; }
        @Override public boolean mechanismFault() { return fault; }
    }

    private DaisyFeedback create(DaisyFeedback.Config config) {
        return DaisyFeedback.create(new SignalCore(clock, driver, operator), config);
    }

    /** One robot loop of 20 ms. */
    private void loop(DaisyFeedback feedback) {
        feedback.update(state);
        clock.advanceMs(20);
    }

    private void loops(DaisyFeedback feedback, int count) {
        for (int i = 0; i < count; i++) loop(feedback);
    }

    @Test
    public void acquiredPlaysOnceOnTheDriversGamepad() {
        DaisyFeedback feedback = create(new DaisyFeedback.Config());
        loop(feedback);
        state.holding = true;
        loops(feedback, 30);
        assertEquals(asList("Acquired"), driver.calls);
        assertEquals(Collections.emptyList(), operator.calls);
    }

    @Test
    public void aFlickeringSensorIsHeldBackByTheCooldown() {
        DaisyFeedback feedback = create(new DaisyFeedback.Config());
        loop(feedback);
        for (int i = 0; i < 10; i++) { // On and off every loop for 400 ms.
            state.holding = !state.holding;
            loops(feedback, 2);
        }
        assertEquals(1, Collections.frequency(driver.calls, "Acquired"));
    }

    @Test
    public void releasedIsNotReportedDuringAShot() {
        DaisyFeedback feedback = create(new DaisyFeedback.Config());
        state.holding = true;
        loop(feedback);
        state.firing = true;
        state.holding = false;
        state.shots = 1;
        loops(feedback, 30);
        assertFalse(driver.calls.contains("Released"));
        assertEquals(asList("Shot fired"), operator.calls);

        state.firing = false;
        state.holding = true;
        loops(feedback, 50);
        state.holding = false; // Dropped, not shot.
        loops(feedback, 30);
        assertEquals(asList("Acquired", "Released"), driver.calls);
    }

    @Test
    public void everyShotCountsButAStateAlreadyTrueAtStartDoesNot() {
        state.shots = 5;
        state.ready = true;
        DaisyFeedback feedback = create(new DaisyFeedback.Config());
        loops(feedback, 10);
        assertEquals(Collections.emptyList(), operator.calls);
        state.shots = 6;
        loops(feedback, 10);
        state.shots = 7;
        loops(feedback, 10);
        assertEquals(asList("Shot fired", "Shot fired"), operator.calls);
    }

    @Test
    public void aFaultInterruptsOnBothGamepads() {
        DaisyFeedback feedback = create(new DaisyFeedback.Config());
        loop(feedback);
        state.holding = true;
        loop(feedback);
        state.fault = true;
        loop(feedback);
        assertEquals(asList("Acquired", "Mechanism fault"), driver.calls);
        assertEquals(asList("Mechanism fault"), operator.calls);
    }

    @Test
    public void turnedOffInConfigItNeverRumbles() {
        DaisyFeedback.Config config = new DaisyFeedback.Config();
        config.enabled = false;
        DaisyFeedback feedback = create(config);
        loop(feedback);
        state.holding = true;
        state.fault = true;
        loops(feedback, 10);
        assertEquals(Collections.emptyList(), driver.calls);
        assertFalse(feedback.isEnabled());
        assertEquals("SIGNAL off: turned off in Config", feedback.status());
        feedback.setEnabled(true); // Cannot turn on what was never set up.
        assertFalse(feedback.isEnabled());
    }

    @Test
    public void anErrorReadingStateTurnsSignalOffWithoutStoppingTheRobot() {
        DaisyFeedback feedback = create(new DaisyFeedback.Config());
        loop(feedback);
        state.failure = new IllegalStateException("sensor unplugged");
        loop(feedback); // Must not throw.
        assertFalse(feedback.isEnabled());
        assertTrue(feedback.status(), feedback.status().contains("sensor unplugged"));
        assertEquals("Gamepads silenced", asList("stop"), driver.calls);
        state.failure = null;
        state.holding = true;
        loops(feedback, 5);
        assertEquals("Stays off after an error", asList("stop"), driver.calls);
    }

    @Test
    public void aBrokenGamepadDoesNotTurnTheOtherOff() {
        HapticOutput broken = new HapticOutput() {
            @Override public void play(Pattern pattern) { throw new IllegalStateException("unplugged"); }
            @Override public void stop() {}
        };
        DaisyFeedback feedback = DaisyFeedback.create(new SignalCore(clock, broken, operator), new DaisyFeedback.Config());
        loop(feedback);
        state.fault = true;
        loop(feedback);
        assertEquals(asList("Mechanism fault"), operator.calls);
        assertTrue(feedback.isEnabled());
    }

    @Test
    public void withOneGamepadOperatorOnlyEventsAreSkipped() {
        DaisyFeedback feedback = DaisyFeedback.create(new SignalCore(clock, driver), new DaisyFeedback.Config());
        assertTrue(feedback.isEnabled());
        loop(feedback);
        state.ready = true;
        state.holding = true;
        loops(feedback, 5);
        assertEquals(asList("Acquired"), driver.calls);
        assertTrue(feedback.diagnostics().toString(), feedback.diagnostics().toString().contains("\"shooterReady\" is off"));
    }

    @Test
    public void turningOffAtRunTimeSilencesAndTurningOnStartsAfresh() {
        DaisyFeedback feedback = create(new DaisyFeedback.Config());
        loop(feedback);
        state.fault = true;
        loop(feedback);
        feedback.setEnabled(false);
        assertEquals(asList("Mechanism fault", "stop"), driver.calls);
        assertEquals("SIGNAL off: turned off at run time", feedback.status());
        loops(feedback, 5);
        feedback.setEnabled(true);
        loops(feedback, 5); // The fault is still true: a starting point, not a new fault.
        assertEquals(asList("Mechanism fault", "stop"), driver.calls);
    }

    @Test
    public void shutdownSilencesAndIsFinal() {
        DaisyFeedback feedback = create(new DaisyFeedback.Config());
        loop(feedback);
        feedback.shutdown();
        feedback.shutdown();
        feedback.setEnabled(true);
        state.holding = true;
        loops(feedback, 5);
        assertEquals(asList("stop"), driver.calls);
        assertEquals("SIGNAL off: shut down", feedback.status());
    }

    @Test
    public void diagnosticsAreBounded() {
        DaisyFeedback.Config config = new DaisyFeedback.Config();
        config.diagnosticLines = 4;
        DaisyFeedback feedback = create(config);
        for (int i = 0; i < 50; i++) {
            state.shots++;
            loops(feedback, 10);
        }
        assertEquals(4, feedback.diagnostics().size());
    }

    @Test
    public void onlyGamepadsThatExistAreUsed() {
        assertArrayEquals(new int[] {1, 2}, DaisyFeedback.existing(new int[] {2, 1, 2, 3, 0}, 2));
        assertArrayEquals(new int[0], DaisyFeedback.existing(null, 2));
        assertArrayEquals(new int[0], DaisyFeedback.existing(new int[] {2}, 1));
    }
}
