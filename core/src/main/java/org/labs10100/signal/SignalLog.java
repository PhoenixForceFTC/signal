package org.labs10100.signal;

/**
 * Receives one line for each decision SIGNAL makes: started, interrupted, dropped and why.
 * Optional and off by default. With the FTC SDK, {@code Signal.robotLog()} writes to the
 * Robot Controller log.
 */
public interface SignalLog {
    void log(String message);
}
