package org.labs10100.signal;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class EventTest {
    private static Event event(Trigger trigger) {
        return new Event("e", Patterns.SHORT_TAP, 1).on(trigger);
    }

    @Test
    public void risingFiresOnceWhenFalseBecomesTrue() {
        Event event = event(Trigger.RISING);
        assertFalse(event.observe(false));
        assertTrue(event.observe(true));
        assertFalse(event.observe(true)); // Staying true does not fire again.
        assertFalse(event.observe(true));
        assertFalse(event.observe(false));
        assertTrue(event.observe(true));
    }

    @Test
    public void theFirstValueOnlySetsTheStartingPoint() {
        Event event = event(Trigger.RISING);
        assertFalse(event.observe(true)); // Already true when watching starts.
        assertFalse(event.observe(true));
        assertFalse(event.observe(false));
        assertTrue(event.observe(true));
    }

    @Test
    public void fallingAndChange() {
        Event falling = event(Trigger.FALLING);
        assertFalse(falling.observe(true));
        assertTrue(falling.observe(false));
        assertFalse(falling.observe(false));
        assertFalse(falling.observe(true));

        Event change = event(Trigger.CHANGE);
        assertFalse(change.observe(false));
        assertTrue(change.observe(true));
        assertFalse(change.observe(true));
        assertTrue(change.observe(false));
    }

    @Test
    public void forgettingMakesTheNextValueANewStartingPoint() {
        Event event = event(Trigger.RISING);
        event.observe(false);
        event.forget();
        assertFalse(event.observe(true));
    }

    @Test
    public void settingsAreChecked() {
        Event event = new Event("e", Patterns.SHORT_TAP, 2);
        assertEquals(Priority.NORMAL, event.getPriority());
        assertEquals(0, event.getCooldownMs());
        assertTrue(event.playsOn(1) && event.playsOn(2));
        event.gamepads(2);
        assertFalse(event.playsOn(1));
        assertTrue(event.playsOn(2));
        assertThrows(() -> event.gamepads(3));
        assertThrows(() -> event.gamepads());
        assertThrows(() -> event.cooldownMs(-1));
        assertThrows(() -> event.priority(null));
        assertThrows(() -> event.on(null));
    }

    static void assertThrows(Runnable action) {
        try {
            action.run();
        } catch (IllegalArgumentException expected) {
            return;
        }
        throw new AssertionError("Expected IllegalArgumentException");
    }
}
