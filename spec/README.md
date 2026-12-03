# SIGNAL pattern specification, version 1

A pattern is a JSON file. Studio writes it and Core will read it. The formal definition is [`v1/pattern.schema.json`](v1/pattern.schema.json).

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

## Changing the format

Because readers reject unknown fields, even an optional new field is a breaking change. Put it in a `v2/` folder, leave `v1/` as it is, and update Studio and Core together.
