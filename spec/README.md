# SIGNAL pattern specification, version 1

A pattern is a JSON file. Studio writes it and SIGNAL Core reads it. The formal definition is [`v1/pattern.schema.json`](v1/pattern.schema.json).

```json
{
  "version": 1,
  "name": "Target locked",
  "description": "Two crisp pulses on both motors.",
  "steps": [
    { "motor1": 1, "motor2": 1, "durationMs": 120 },
    { "motor1": 0, "motor2": 0, "durationMs": 80 },
    { "motor1": 1, "motor2": 1, "durationMs": 120 }
  ]
}
```

| Field | Rule |
| --- | --- |
| `version` | Exactly `1` |
| `name` | 1 to 60 characters, not only spaces |
| `description` | 0 to 280 characters. Required, but may be empty |
| `steps` | 1 to 64 steps, played in order |
| `motor1`, `motor2` | Number from 0 to 1. Both 0 is a pause |
| `durationMs` | Whole number from 1 to 10000 |

Characters are Unicode code points. In Java, use `codePointCount`, not `length`.

Readers must reject anything else, including unknown fields. A typo then shows up as an error and not as a pattern that feels wrong.

## How it maps to the FTC SDK

Each step is one call to `Gamepad.RumbleEffect.Builder.addStep(double rumble1, double rumble2, int durationMs)`. `motor1` is `rumble1` and `motor2` is `rumble2`.

Read from the RobotCore 12.0.0 source:

- Power is clipped to 0–1 and sent as a whole number from 0 to 255.
- `rumble1` drives the `large` motor and `rumble2` the `small` one. The SDK sample says these are left and right on Xbox and PS4 controllers, and that the Etpark controller may only respond to `rumble1`, at full power.
- `addStep` turns negative durations into 0, so `RUMBLE_DURATION_CONTINUOUS` (-1) does not work inside an effect. That is why the format has no continuous step.

The limits on name, description, step count and step length are SIGNAL's choices. The SDK does not set them.

## Fixtures

Every implementation must accept all files in [`v1/fixtures/valid`](v1/fixtures/valid) and reject all files in [`v1/fixtures/invalid`](v1/fixtures/invalid).

[`v1/fixtures/expected.json`](v1/fixtures/expected.json) says exactly what each file must read as: for valid files, the name, description and steps; for invalid files, the problems, in order and word for word. Studio's TypeScript tests and SIGNAL Core's Java tests both check it, so the two read every file the same way. Add an entry there with every new fixture.

Some behaviour the fixtures pin down, because it follows JavaScript's `JSON.parse`:

- `100`, `100.0` and `1e2` are the same number, so all are whole-number durations.
- A field that appears twice keeps its last value.
- "Not only spaces" uses JavaScript's list of white space, which includes characters such as U+00A0 and U+3000.

## Presets

[`v1/presets`](v1/presets) holds Studio's twelve presets as pattern files, numbered in Studio's order. Studio's preset list and Core's `Patterns` class are both tested against them.

## Vocabulary

[`v1/vocabulary`](v1/vocabulary) holds the SIGNAL tactile vocabulary: six FTC robot-state patterns, as ordinary version 1 files. Studio shows them as the **FTC vocabulary** group and Core has them as `Vocabulary`; both are tested against these files. Meanings, priorities and triggers are in [docs/research/tactile-vocabulary.md](../docs/research/tactile-vocabulary.md), because the pattern format itself has no fields for them.

## Changing the format

Because readers reject unknown fields, even an optional new field is a breaking change. Put it in a `v2/` folder, leave `v1/` as it is, and update Studio and Core together.
