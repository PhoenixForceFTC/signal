package org.labs10100.signal;

/** A source of monotonic time. Tests pass a fake one to control time exactly. */
public interface Clock {
    /** Nanoseconds from an arbitrary start. Only differences matter. Must never go backwards. */
    long nanoTime();

    /** {@link System#nanoTime()}, which is monotonic, unlike the wall clock. */
    Clock SYSTEM = new Clock() {
        @Override
        public long nanoTime() {
            return System.nanoTime();
        }
    };
}
