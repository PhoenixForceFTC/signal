package org.labs10100.signal;

/**
 * How important an event's feedback is. A higher priority interrupts a lower one that is playing.
 * Equal or lower priorities never interrupt: they wait briefly, then are dropped if still waiting.
 */
public enum Priority {
    /** Nice to know. */
    LOW,
    /** The default. */
    NORMAL,
    /** Should not be missed. */
    HIGH,
    /** Safety and match-critical warnings. Nothing interrupts these. */
    CRITICAL
}
