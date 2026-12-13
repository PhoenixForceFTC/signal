# Using Studio patterns in SIGNAL Core

SIGNAL Studio has two exports. Pick the one that fits your team.

| | FTC SDK only | SIGNAL Core |
| --- | --- | --- |
| Needs SIGNAL Core installed | No | Yes |
| What Studio gives you | A class with a `Gamepad.RumbleEffect` | A class with a SIGNAL `Pattern` |
| You write | Your own "only when it changes" logic | `signal.when(...)` and `signal.update()` |
| Priorities, cooldowns, no late feedback | Write them yourself | Built in |

Both play exactly the same steps.

## Method 1: Exported Java class (recommended)

1. In Studio, under **03 Export**, choose **SIGNAL Core**.
2. Choose **Copy Java** or **Download**, and save it as a new file in `TeamCode/src/main/java/org/firstinspires/ftc/teamcode/`. Its name is shown under the button, such as `TargetLockedPattern.java`.
3. Register it in init and watch its condition in the loop. Studio shows both lines:

   ```java
   signal.register("targetLocked", TargetLockedPattern.PATTERN);
   ```

   ```java
   signal.when("targetLocked", vision.hasTarget());
   signal.update();
   ```

   To let the compiler check the name, keep the event instead: `Event targetLocked = signal.register(...)`, then `signal.when(targetLocked, ...)`.

The pattern is in your code, so nothing can go missing at competition, and it is checked again when the class loads. [`examples/core/TargetLockedPattern.java`](../../examples/core/TargetLockedPattern.java) is a real export, and the tests check that it matches Studio's output and the JSON fixture.

## Method 2: Pattern file

Useful for trying patterns without rebuilding, for example while tuning on a practice field.

1. In Studio, choose **Download JSON**. You get a file such as `TargetLocked.signal.json`.
2. Copy it to the Robot Controller, for example into `/sdcard/FIRST/signal/`, using Android Studio's Device Explorer or `adb push`.
3. Read it in init:

   ```java
   Pattern locked = PatternJson.read(new File("/sdcard/FIRST/signal/TargetLocked.signal.json"));
   signal.register("targetLocked", locked);
   ```

If the file is missing or invalid, `read` throws a `PatternException` that names the file and lists each problem in the same words Studio uses. The OpMode stops in init with that message on the Driver Station, instead of failing silently during a match.

The file method has only been tested on a computer, not on a Control Hub. File locations and permissions can differ between Robot Controller devices.

## What stays the same, and what does not

- Studio's **Intensity** and **Speed** sliders are applied before export. Core receives the final steps.
- Pattern names and descriptions are kept, but Core identifies events by the name you pass to `register()`, not the pattern's name.
- Core reads only specification version 1. A file from a future Studio with version 2 is refused with "Unsupported version: 2. Expected 1."

## How compatibility is checked

- `/spec/v1/fixtures/expected.json` lists what every fixture must read as, and the exact error messages for every invalid one. Studio's TypeScript tests and Core's Java tests both check every fixture against it.
- `/spec/v1/presets` holds the twelve presets as files. Studio's preset list and Core's `Patterns` are both tested against them.
- Core's tests compile Studio's Java export for Core and check it equals the same pattern read from JSON.
