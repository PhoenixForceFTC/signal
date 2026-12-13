package org.labs10100.signal;

/** Time that moves only when a test says so. */
final class FakeClock implements Clock {
    private long now = 1_000_000_000L; // Not zero, so nothing depends on starting at 0.

    @Override
    public long nanoTime() {
        return now;
    }

    void advanceMs(long ms) {
        now += ms * 1_000_000L;
    }
}
