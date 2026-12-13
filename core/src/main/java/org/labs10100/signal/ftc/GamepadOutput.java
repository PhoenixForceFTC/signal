package org.labs10100.signal.ftc;

import com.qualcomm.robotcore.hardware.Gamepad;

import org.labs10100.signal.HapticOutput;
import org.labs10100.signal.Pattern;

import java.util.HashMap;
import java.util.Map;

/**
 * Plays patterns on one FTC gamepad, using only the SDK's documented rumble API:
 * {@code Gamepad.RumbleEffect.Builder.addStep(double, double, int)}, {@code build()},
 * {@code runRumbleEffect(RumbleEffect)} and {@code stopRumble()}.
 *
 * <p>From the FTC SDK 12.0.0 source: runRumbleEffect returns at once and replaces any effect that
 * is playing or still waiting to be sent; it wraps the effect in a new object but shares its list
 * of steps, which is safe because SIGNAL never changes a built effect; and the effect reaches the
 * controller through the Driver Station a little later. The SDK cannot tell whether the controller
 * actually vibrated, and neither can SIGNAL.
 */
public final class GamepadOutput implements HapticOutput {
    private final Gamepad gamepad;
    /** Each pattern is turned into an SDK effect once, then reused. */
    private final Map<Pattern, Gamepad.RumbleEffect> effects = new HashMap<>();

    public GamepadOutput(Gamepad gamepad) {
        if (gamepad == null) throw new IllegalArgumentException("Gamepad cannot be null.");
        this.gamepad = gamepad;
    }

    @Override
    public void play(Pattern pattern) {
        Gamepad.RumbleEffect effect = effects.get(pattern);
        if (effect == null) {
            effect = toEffect(pattern);
            effects.put(pattern, effect);
        }
        gamepad.runRumbleEffect(effect);
    }

    @Override
    public void stop() {
        gamepad.stopRumble();
    }

    /** One SDK step per pattern step: motor1 is rumble1 (the large motor), motor2 is rumble2. */
    public static Gamepad.RumbleEffect toEffect(Pattern pattern) {
        Gamepad.RumbleEffect.Builder builder = new Gamepad.RumbleEffect.Builder();
        for (Pattern.Step step : pattern.steps()) {
            builder.addStep(step.motor1(), step.motor2(), step.durationMs());
        }
        return builder.build();
    }
}
