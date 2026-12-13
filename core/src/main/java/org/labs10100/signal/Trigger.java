package org.labs10100.signal;

/** Which change in a condition fires an event watched with {@link SignalCore#when}. */
public enum Trigger {
    /** False becomes true. The default: "it just happened". */
    RISING,
    /** True becomes false: "it just stopped". */
    FALLING,
    /** Either change. */
    CHANGE
}
