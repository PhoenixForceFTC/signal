package org.labs10100.signal;

import java.util.ArrayList;
import java.util.List;

/** Records what would have been sent to a gamepad. */
final class FakeOutput implements HapticOutput {
    final List<String> calls = new ArrayList<>();

    @Override
    public void play(Pattern pattern) {
        calls.add(pattern.name());
    }

    @Override
    public void stop() {
        calls.add("stop");
    }
}
