package org.labs10100.signal;

import static java.util.Arrays.asList;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import org.junit.Test;

/**
 * The behaviour teams rely on, loop by loop, with a fake clock and fake gamepads. As in a real
 * OpMode, each loop calls when() at most once per event, then update().
 *
 * <p>Pattern lengths used: SHORT_TAP 80 ms, DOUBLE_TAP 250 ms, TRIPLE_TAP 420 ms,
 * HEARTBEAT 910 ms, ATTENTION_REQUIRED 1400 ms. The default gap between patterns is 100 ms.
 */
public class SignalCoreTest {
    private final FakeClock clock = new FakeClock();
    private final FakeOutput pad1 = new FakeOutput();
    private final FakeOutput pad2 = new FakeOutput();
    private final SignalCore signal = new SignalCore(clock, pad1);

    private static List<String> calls(String... calls) {
        return asList(calls);
    }

    // Edge detection

    @Test
    public void aConditionTurningTruePlaysOnce() {
        Event acquired = signal.register("acquired", Patterns.DOUBLE_TAP);
        signal.when(acquired, false);
        signal.update();
        signal.when(acquired, true);
        signal.update();
        assertEquals(calls("Double tap"), pad1.calls);

        for (int loop = 0; loop < 200; loop++) { // Stays true for two seconds of loops.
            clock.advanceMs(10);
            signal.when(acquired, true);
            signal.update();
        }
        assertEquals(calls("Double tap"), pad1.calls);
    }

    @Test
    public void namesWorkLikeEvents() {
        signal.register("acquired", Patterns.DOUBLE_TAP);
        signal.when("acquired", false);
        signal.update();
        signal.when("acquired", true);
        signal.update();
        assertEquals(calls("Double tap"), pad1.calls);
    }

    @Test
    public void aConditionAlreadyTrueAtTheStartDoesNotPlay() {
        Event ready = signal.register("ready", Patterns.SHORT_TAP);
        signal.when(ready, true);
        signal.update();
        assertEquals(calls(), pad1.calls);
        signal.when(ready, false);
        signal.update();
        signal.when(ready, true);
        signal.update();
        assertEquals(calls("Short tap"), pad1.calls);
    }

    @Test
    public void fallingTrigger() {
        Event released = signal.register("released", Patterns.SHORT_TAP).on(Trigger.FALLING);
        signal.when(released, true);
        signal.update();
        signal.when(released, false);
        signal.update();
        assertEquals(calls("Short tap"), pad1.calls);
    }

    @Test
    public void onlyTheFirstWhenPerLoopCounts() {
        // A team checks two sensors for one event: one sees the game piece, the other does not.
        Event acquired = signal.register("acquired", Patterns.SHORT_TAP);
        signal.when(acquired, false);
        signal.update();
        for (int loop = 0; loop < 100; loop++) { // One second.
            clock.advanceMs(10);
            signal.when(acquired, true);  // Left sensor.
            signal.when(acquired, false); // Right sensor. Ignored and reported.
            signal.update();
        }
        assertEquals("Plays once, instead of every time the pattern ends", calls("Short tap"), pad1.calls);
        assertEquals(1, signal.problems().size());
        assertTrue(signal.problems().get(0), signal.problems().get(0).contains("more than once before update()"));
    }

    // trigger()

    @Test
    public void triggerPlaysWithoutACondition() {
        Event hello = signal.register("hello", Patterns.SHORT_TAP);
        signal.trigger(hello);
        assertEquals("Nothing is sent before update()", calls(), pad1.calls);
        signal.update();
        assertEquals(calls("Short tap"), pad1.calls);
    }

    @Test
    public void triggerInBackToBackLoopsCountsOnce() {
        Event acquired = signal.register("acquired", Patterns.SHORT_TAP);
        for (int loop = 0; loop < 100; loop++) { // if (holding) signal.trigger(acquired); for a second.
            clock.advanceMs(10);
            signal.trigger(acquired);
            signal.update();
        }
        assertEquals("Plays once, instead of every time the pattern ends", calls("Short tap"), pad1.calls);

        clock.advanceMs(10);
        signal.update(); // A loop without a trigger ends the run.
        clock.advanceMs(10);
        signal.trigger(acquired);
        signal.update();
        assertEquals(calls("Short tap", "Short tap"), pad1.calls);
        assertEquals("This is how trigger() works, not a mistake", 0, signal.problems().size());
    }

    // Duplicates and cooldowns

    @Test
    public void duplicatesAreDropped() {
        List<String> lines = new ArrayList<>();
        signal.setLog(lines::add);
        Event tap = signal.register("tap", Patterns.DOUBLE_TAP);
        signal.trigger(tap);
        signal.trigger(tap); // Same loop.
        signal.update();
        clock.advanceMs(50);
        signal.update();
        clock.advanceMs(50);
        signal.trigger(tap); // A separate trigger while it plays.
        signal.update();
        assertEquals(calls("Double tap"), pad1.calls);
        assertTrue(lines.toString(), lines.contains("Gamepad 1: dropped \"tap\" because it is already playing or waiting."));

        clock.advanceMs(200);
        signal.update();
        clock.advanceMs(50); // 350 ms: it ended at 250 and the gap has passed. No cooldown.
        signal.trigger(tap);
        signal.update();
        assertEquals(calls("Double tap", "Double tap"), pad1.calls);
    }

    @Test
    public void cooldownDropsTriggersUntilItExpires() {
        Event shot = signal.register("shot", Patterns.SHORT_TAP).cooldownMs(1000);
        signal.trigger(shot);
        signal.update();
        clock.advanceMs(999);
        signal.trigger(shot);
        signal.update();
        assertEquals(calls("Short tap"), pad1.calls);
        signal.update();
        clock.advanceMs(1); // Exactly 1000 ms after the last start.
        signal.trigger(shot);
        signal.update();
        assertEquals(calls("Short tap", "Short tap"), pad1.calls);
    }

    @Test
    public void hugeCooldownsAndDelaysDoNotOverflow() {
        signal.setMaxDelayMs(Long.MAX_VALUE);
        Event once = signal.register("once", Patterns.SHORT_TAP).cooldownMs(Long.MAX_VALUE); // "Never again".
        Event warning = signal.register("warning", Patterns.ATTENTION_REQUIRED).priority(Priority.CRITICAL);
        Event tap = signal.register("tap", Patterns.SHORT_TAP);
        signal.trigger(once);
        signal.update();
        signal.update();
        clock.advanceMs(1_000_000);
        signal.trigger(once);
        signal.update();
        assertEquals(calls("Short tap"), pad1.calls);

        signal.trigger(warning);
        signal.update();
        signal.trigger(tap);
        clock.advanceMs(1500); // Waited the whole warning and gap; with no maximum delay it still plays.
        signal.update();
        assertEquals(calls("Short tap", "Attention required", "Short tap"), pad1.calls);
    }

    // Priority

    @Test
    public void higherPriorityInterrupts() {
        Event beat = signal.register("beat", Patterns.HEARTBEAT);
        Event warning = signal.register("warning", Patterns.ATTENTION_REQUIRED).priority(Priority.HIGH);
        signal.trigger(beat);
        signal.update();
        clock.advanceMs(100);
        signal.trigger(warning);
        signal.update();
        assertEquals(calls("Heartbeat", "Attention required"), pad1.calls);
        assertEquals("warning", signal.playing(1));
    }

    @Test
    public void lowerPriorityNeverInterruptsAWarning() {
        Event warning = signal.register("warning", Patterns.ATTENTION_REQUIRED).priority(Priority.CRITICAL);
        Event tap = signal.register("tap", Patterns.SHORT_TAP);
        signal.trigger(warning);
        signal.update();
        long tapStartedAt = -1;
        for (int ms = 10; ms <= 1600; ms += 10) {
            clock.advanceMs(10);
            if (ms % 100 == 0) signal.trigger(tap); // A button pressed every 100 ms.
            signal.update();
            if (tapStartedAt < 0 && pad1.calls.size() == 2) tapStartedAt = ms;
        }
        // Taps never interrupted the warning. Each press waited, was dropped as out of date after
        // 500 ms, and a later press asked again. The one from 1300 ms played after the warning
        // (1400 ms) and the gap (100 ms).
        assertEquals(calls("Attention required", "Short tap"), pad1.calls);
        assertEquals(1500, tapStartedAt);
    }

    @Test
    public void staleFeedbackIsDroppedNotPlayedLate() {
        Event warning = signal.register("warning", Patterns.ATTENTION_REQUIRED).priority(Priority.CRITICAL);
        Event tap = signal.register("tap", Patterns.SHORT_TAP);
        signal.trigger(warning);
        signal.update();
        clock.advanceMs(100);
        signal.trigger(tap);
        signal.update();
        assertEquals(1, signal.waiting(1));
        clock.advanceMs(501);
        signal.update();
        assertEquals(0, signal.waiting(1));
        clock.advanceMs(1000);
        signal.update();
        assertEquals(calls("Attention required"), pad1.calls);
    }

    @Test
    public void lowerPriorityPlaysAfterTheWarningAndGapIfStillFresh() {
        signal.setMaxDelayMs(2000);
        Event warning = signal.register("warning", Patterns.ATTENTION_REQUIRED).priority(Priority.CRITICAL);
        Event tap = signal.register("tap", Patterns.SHORT_TAP);
        signal.trigger(warning);
        signal.update();
        clock.advanceMs(100);
        signal.trigger(tap);
        signal.update();
        clock.advanceMs(1300); // 1400 ms: the warning has ended, the gap has not.
        signal.update();
        assertEquals(calls("Attention required"), pad1.calls);
        clock.advanceMs(99);
        signal.update();
        assertEquals(calls("Attention required"), pad1.calls);
        clock.advanceMs(1); // 1500 ms.
        signal.update();
        assertEquals(calls("Attention required", "Short tap"), pad1.calls);
    }

    @Test
    public void equalPriorityWaitsItsTurnInOrder() {
        Event first = signal.register("first", Patterns.DOUBLE_TAP);
        Event second = signal.register("second", Patterns.SHORT_TAP);
        signal.trigger(first);
        signal.trigger(second); // Same loop, same priority.
        signal.update();
        clock.advanceMs(100);
        signal.update();
        assertEquals("Equal priority never interrupts", calls("Double tap"), pad1.calls);
        clock.advanceMs(150); // 250 ms: the first has ended.
        signal.update();
        assertEquals("The gap keeps them apart", calls("Double tap"), pad1.calls);
        clock.advanceMs(100);
        signal.update();
        assertEquals(calls("Double tap", "Short tap"), pad1.calls);
    }

    @Test
    public void aZeroGapPlaysBackToBack() {
        signal.setGapMs(0);
        Event first = signal.register("first", Patterns.DOUBLE_TAP);
        Event second = signal.register("second", Patterns.SHORT_TAP);
        signal.trigger(first);
        signal.trigger(second);
        signal.update();
        clock.advanceMs(250);
        signal.update();
        assertEquals(calls("Double tap", "Short tap"), pad1.calls);
    }

    @Test
    public void aHigherPriorityDoesNotWaitForTheGap() {
        Event tap = signal.register("tap", Patterns.SHORT_TAP);
        Event warning = signal.register("warning", Patterns.ATTENTION_REQUIRED).priority(Priority.HIGH);
        signal.trigger(tap);
        signal.update();
        clock.advanceMs(90); // The tap ended at 80 ms; the gap lasts until 180 ms.
        signal.trigger(warning);
        signal.update();
        assertEquals("It could have interrupted the tap, so it does not wait",
                calls("Short tap", "Attention required"), pad1.calls);
    }

    @Test
    public void inOneLoopTheHighestPriorityGoesFirst() {
        Event tap = signal.register("tap", Patterns.SHORT_TAP);
        Event jam = signal.register("jam", Patterns.MECHANISM_JAMMED).priority(Priority.HIGH);
        signal.trigger(tap);
        signal.trigger(jam);
        signal.update();
        assertEquals("Only one effect is sent per update", calls("Mechanism jammed"), pad1.calls);
    }

    @Test
    public void waitingIsBounded() {
        signal.setMaxDelayMs(10_000);
        Event warning = signal.register("warning", Patterns.ATTENTION_REQUIRED).priority(Priority.CRITICAL);
        signal.trigger(warning);
        signal.update();
        for (int i = 0; i < 12; i++) {
            signal.trigger(signal.register("low" + i, Patterns.SHORT_TAP).priority(Priority.LOW));
        }
        assertEquals(FeedbackScheduler.MAX_WAITING, signal.waiting(1));
        signal.trigger(signal.register("high", Patterns.SHORT_TAP).priority(Priority.HIGH));
        assertEquals("Replaces the lowest-priority, newest request", FeedbackScheduler.MAX_WAITING, signal.waiting(1));
        clock.advanceMs(1500);
        signal.update();
        assertEquals(calls("Attention required", "Short tap"), pad1.calls);
        assertEquals("high", signal.playing(1));
    }

    // Two gamepads

    @Test
    public void gamepadsAreIndependent() {
        SignalCore two = new SignalCore(clock, pad1, pad2);
        Event driver = two.register("driver", Patterns.SHORT_TAP).gamepads(1);
        Event operator = two.register("operator", Patterns.DOUBLE_TAP).gamepads(2);
        Event warning = two.register("warning", Patterns.ATTENTION_REQUIRED).priority(Priority.CRITICAL).gamepads(2);
        Event both = two.register("both", Patterns.TRIPLE_TAP);

        two.trigger(driver);
        two.trigger(operator);
        two.update();
        assertEquals(calls("Short tap"), pad1.calls);
        assertEquals(calls("Double tap"), pad2.calls);

        clock.advanceMs(300);
        two.trigger(warning);
        two.update();
        clock.advanceMs(10);
        two.trigger(both); // Plays at once on gamepad 1; waits behind the warning on gamepad 2.
        two.update();
        assertEquals(calls("Short tap", "Triple tap"), pad1.calls);
        assertEquals(calls("Double tap", "Attention required"), pad2.calls);
        assertEquals(1, two.waiting(2));
        assertEquals(0, two.waiting(1));

        two.shutdown();
        assertEquals("stop", pad1.calls.get(pad1.calls.size() - 1));
        assertEquals("stop", pad2.calls.get(pad2.calls.size() - 1));
    }

    // Cancel, reset, shutdown

    @Test
    public void cancelStopsPlaybackAndDropsWaitingButKeepsCooldowns() {
        Event beat = signal.register("beat", Patterns.HEARTBEAT).cooldownMs(5000);
        Event tap = signal.register("tap", Patterns.SHORT_TAP);
        signal.trigger(beat);
        signal.update();
        signal.trigger(tap);
        signal.cancel();
        assertEquals(calls("Heartbeat", "stop"), pad1.calls);
        assertNull(signal.playing(1));
        assertEquals(0, signal.waiting(1));
        signal.update();
        signal.trigger(beat); // Still cooling down.
        signal.update();
        assertEquals(calls("Heartbeat", "stop"), pad1.calls);
    }

    @Test
    public void cancelWhenQuietSendsNothing() {
        signal.register("tap", Patterns.SHORT_TAP);
        signal.cancel();
        assertEquals(calls(), pad1.calls);
    }

    @Test
    public void resetForgetsCooldownsAndConditions() {
        Event beat = signal.register("beat", Patterns.HEARTBEAT).cooldownMs(5000);
        signal.when(beat, false);
        signal.update();
        signal.when(beat, true);
        signal.update();
        signal.reset();
        assertEquals(calls("Heartbeat", "stop"), pad1.calls);

        signal.when(beat, true); // A new starting point after reset: does not fire.
        signal.update();
        assertEquals(calls("Heartbeat", "stop"), pad1.calls);
        signal.trigger(beat); // Cooldown forgotten, and no gap after a cancel.
        signal.update();
        assertEquals(calls("Heartbeat", "stop", "Heartbeat"), pad1.calls);
    }

    @Test
    public void shutdownSilencesAndIgnoresLaterCalls() {
        Event tap = signal.register("tap", Patterns.SHORT_TAP);
        signal.shutdown();
        assertEquals("Stops even when SIGNAL thinks nothing is playing", calls("stop"), pad1.calls);
        signal.when(tap, false);
        signal.update();
        signal.when(tap, true);
        signal.trigger(tap);
        signal.trigger("unknown");
        signal.update();
        signal.shutdown();
        assertEquals(calls("stop"), pad1.calls);
        assertEquals("Gamepad 1: stopped", signal.status());
    }

    // Mistakes

    @Test
    public void setUpMistakesThrowInInit() {
        signal.register("acquired", Patterns.SHORT_TAP);
        EventTest.assertThrows(() -> signal.register("acquired", Patterns.DOUBLE_TAP));
        EventTest.assertThrows(() -> signal.register(" ", Patterns.DOUBLE_TAP));
        EventTest.assertThrows(() -> signal.register("x", null));
        EventTest.assertThrows(() -> signal.event("aquired"));
        EventTest.assertThrows(() -> signal.setMaxDelayMs(-1));
        EventTest.assertThrows(() -> signal.setGapMs(-1));
        EventTest.assertThrows(() -> new SignalCore(clock));
        EventTest.assertThrows(() -> new SignalCore(clock, pad1, null));
    }

    @Test
    public void loopMistakesAreReportedNotThrown() {
        Event acquired = signal.register("acquired", Patterns.SHORT_TAP);
        Event foreign = new SignalCore(clock, pad2).register("acquired", Patterns.SHORT_TAP);
        for (int loop = 0; loop < 50; loop++) {
            signal.when("aquired", true); // A typo, in a branch that might only run mid-match.
            signal.trigger("aquired");
            signal.when(foreign, true);
            signal.trigger((Event) null);
            assertNull(signal.playing(2));
            assertEquals(0, signal.waiting(2));
            signal.update();
        }
        List<String> problems = signal.problems();
        assertEquals("Each problem once, however often it happens", 5, problems.size());
        assertEquals("when(): No event named \"aquired\". Register it first: signal.register(\"aquired\", pattern). "
                + "Registered: [acquired].", problems.get(0));
        assertTrue(problems.toString(), problems.get(2).contains("registered with a different Signal"));
        assertTrue(signal.status(), signal.status().contains("\nProblem: when(): No event named \"aquired\""));

        signal.when(acquired, false); // Everything else keeps working.
        signal.update();
        signal.when(acquired, true);
        signal.update();
        assertEquals(calls("Short tap"), pad1.calls);
    }

    @Test
    public void problemsAreBounded() {
        for (int i = 0; i < 20; i++) signal.trigger("missing" + i);
        assertEquals(Reporter.MAX_PROBLEMS, signal.problems().size());
    }

    @Test
    public void eachNewProblemReachesTheHookOnce() {
        final List<String> found = new ArrayList<>();
        SignalCore withHook = new SignalCore(clock, pad1) {
            @Override
            protected void problemFound(String problem) {
                found.add(problem);
            }
        };
        for (int loop = 0; loop < 10; loop++) {
            withHook.trigger("missing");
            withHook.update();
        }
        assertEquals(1, found.size());
    }

    @Test
    public void outputErrorsDoNotReachTheRobotLoop() {
        final List<String> played = new ArrayList<>();
        HapticOutput flaky = new HapticOutput() {
            @Override
            public void play(Pattern pattern) {
                if (played.isEmpty()) {
                    played.add("failed");
                    throw new IllegalStateException("glitch");
                }
                played.add(pattern.name());
            }

            @Override
            public void stop() {
                throw new IllegalStateException("glitch");
            }
        };
        SignalCore core = new SignalCore(clock, flaky);
        Event tap = core.register("tap", Patterns.SHORT_TAP);
        core.trigger(tap);
        core.update(); // Throws inside, caught.
        assertNull(core.playing(1));
        core.update();
        core.trigger(tap);
        core.update();
        assertEquals(asList("failed", "Short tap"), played);
        core.shutdown(); // stop() throws inside, caught.
        assertEquals(asList(
                "Gamepad 1 could not play \"tap\": java.lang.IllegalStateException: glitch.",
                "Gamepad 1 could not stop: java.lang.IllegalStateException: glitch."), core.problems());
    }

    @Test
    public void aBrokenLogIsTurnedOff() {
        final int[] calls = {0};
        signal.setLog(message -> {
            calls[0]++;
            throw new IllegalStateException("disk full");
        });
        Event tap = signal.register("tap", Patterns.SHORT_TAP);
        signal.trigger(tap);
        signal.update();
        signal.update();
        assertEquals(calls("Short tap"), pad1.calls);
        assertEquals(1, calls[0]);
        assertEquals(asList("The log threw java.lang.IllegalStateException: disk full and was turned off."), signal.problems());
    }

    // Status and logging

    @Test
    public void statusAndPlayingFollowSignalsOwnTiming() {
        Event tap = signal.register("tap", Patterns.DOUBLE_TAP);
        assertEquals("Gamepad 1: quiet", signal.status());
        signal.trigger(tap);
        signal.update();
        assertEquals("Gamepad 1: playing tap", signal.status());
        clock.advanceMs(249);
        assertEquals("tap", signal.playing(1));
        clock.advanceMs(1);
        assertNull(signal.playing(1));
    }

    @Test
    public void logsEveryDecision() {
        List<String> lines = new ArrayList<>();
        signal.setLog(lines::add);
        Event tap = signal.register("tap", Patterns.SHORT_TAP).cooldownMs(1000);
        Event jam = signal.register("jam", Patterns.MECHANISM_JAMMED).priority(Priority.HIGH);
        signal.trigger(tap);
        signal.update();
        signal.trigger(jam);
        signal.update();
        signal.trigger(tap);
        signal.trigger(jam);
        assertEquals(asList(
                "Gamepad 1: queued \"tap\" (NORMAL).",
                "Gamepad 1: playing \"tap\" (Short tap).",
                "Gamepad 1: queued \"jam\" (HIGH).",
                "Gamepad 1: \"jam\" interrupts \"tap\".",
                "Gamepad 1: playing \"jam\" (Mechanism jammed).",
                "Gamepad 1: dropped \"tap\" because its cooldown has not passed.",
                "Ignored trigger(\"jam\"): it was also triggered in the previous loop."), lines);
        signal.setLog(null);
        signal.trigger(tap);
        assertEquals(7, lines.size());
    }

    @Test
    public void registeredEventsAreListedInOrder() {
        signal.register("b", Patterns.SHORT_TAP);
        signal.register("a", Patterns.SHORT_TAP);
        assertEquals(asList("b", "a"), new ArrayList<>(signal.events().keySet()));
        assertEquals(1, signal.gamepadCount());
        assertEquals(Collections.emptyList(), pad1.calls);
    }
}
