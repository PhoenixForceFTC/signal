# Troubleshooting SIGNAL Core

## Nothing rumbles

Check in this order:

1. **Does the gamepad have rumble?** The Logitech F310 has none. Try the Studio export or the SDK's own rumble sample to rule SIGNAL out.
2. **Is `update()` called every loop?** Nothing starts without it.
3. **Is `when()` called every loop, with the live value?** Passing a value read once in init never changes.
4. **Was the condition already true when watching started?** The first value is only a starting point and does not fire. Make it false, then true, or use `trigger()`.
5. **Is the event on the right gamepad?** `.gamepads(2)` plays only on the second gamepad passed to `new Signal(...)`.
6. **Does `signal.status()` list a problem?** Put it on telemetry. Mistakes in the loop, such as a misspelled event name, do not crash the OpMode: they are listed there and in the Robot Controller log, and that event does nothing.
7. **Was it dropped?** Turn on logging and read the reason:

   ```java
   signal.setLog(Signal.robotLog());
   ```

   Each decision appears in the Robot Controller log under the tag `SIGNAL`, such as `Gamepad 1: dropped "acquired" because its cooldown has not passed.` Or show `signal.status()` on telemetry.
8. **Some controllers only respond to motor 1, or only at full power,** according to the FTC SDK's rumble sample. Try `Patterns.SHORT_TAP`, which uses both motors at full power.

SIGNAL cannot tell whether the controller actually vibrated. Neither can the FTC SDK: `isRumbling()` is a guess from the effect's length.

## "Gamepad 1 is null"

The `Signal` was created where the OpMode's fields are declared. The SDK sets `gamepad1` and `gamepad2` just before `init()` or `runOpMode()`. Create it there.

## "Problem: when(): No event named ..."

The name passed to `when()` or `trigger()` does not match any `register()` call. Names are case-sensitive. The message lists the names that are registered. That line does nothing until it is fixed; the rest of SIGNAL keeps working.

To make the compiler find these, keep the `Event` from `register()` and pass it instead of the name: `signal.when(acquired, ...)`.

`signal.event("name")` is for init, and does throw for an unknown name.

## "Problem: when(...) was called more than once before update()"

Two `when()` calls for one event in the same loop, often one per sensor. Only the first counts. Combine them: `signal.when(acquired, left.has() || right.has())`, or register two events.

## It plays more than once

- **The condition flickers.** A sensor reading that goes true, false, true within a few loops fires each time it turns true. Add a cooldown, `.cooldownMs(500)`, or smooth the reading in your own code.
- **`reset()` is being called every loop.** It makes the next value a new starting point each time.
- **Two events share a condition.** Each fires on its own.
- **`trigger()` was called, a loop was skipped, then it was called again.** Back-to-back calls count as one, but a gap of even one loop starts a new event. For a condition, use `when()`.

## It plays late, or not at all, during another pattern

That is the scheduler working as designed. Feedback of equal or lower priority waits for the playing pattern. If it cannot start within 500 ms it is dropped, because a buzz for something that happened a second ago misleads the driver. To change this:

- Give the event a higher priority, so it interrupts: `.priority(Priority.HIGH)`.
- Allow a longer wait: `signal.setMaxDelayMs(1000)`.
- Use shorter patterns for frequent events.

See "How events behave" in the [API reference](api.md).

## Rumble keeps going after the OpMode stops

Call `signal.shutdown()` when the OpMode stops: in `stop()` for an iterative OpMode, or in a `finally` block around the `runOpMode()` loop. It tells every gamepad to stop. The SDK itself does not.

If an iterative OpMode stops because of an error, the SDK does not call `stop()`. The pattern that was playing then runs to its end, at most 1.4 seconds for the presets.

## A pattern is cut short, or the wrong one plays

Something else is rumbling the same gamepad: your own `gamepad1.rumble(...)` or `runRumbleEffect(...)`, a second `Signal`, or a library. The SDK keeps only the newest effect, so each replaces the other, and SIGNAL cannot see it. Its priorities then no longer protect warnings. Let one `Signal` do all the rumbling on a gamepad.

## Two patterns run together

SIGNAL waits 100 ms after a pattern before starting the next. If they still blur, lengthen the gap: `signal.setGapMs(200)`. Tell us what works on your controllers: the default has not been tuned on real hardware.

## "Invalid SIGNAL pattern in ..."

A pattern file broke a rule. The message lists each problem, in the same words SIGNAL Studio uses. Open the file in Studio with **Import JSON**, fix it, and export it again.

## The robot loop is slow

SIGNAL does a few comparisons per event per loop and never waits. On a laptop, 12 events on 2 gamepads take about 0.2 microseconds per loop. That has not been measured on a Control Hub, so if you suspect SIGNAL, time your loop with and without `update()` and tell us what you find. The `status()` method builds new text each call, so show it on telemetry rather than calling it many times per loop.
