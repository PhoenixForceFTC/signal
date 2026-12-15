# Hardware support

Where SIGNAL works, and how far each part has been checked. Studio shows the same list under **Help → Hardware support** (from `studio/src/preview/support.ts`); change both together.

**Nothing has been felt on a physical controller, phone motor or robot yet.** Marks are explained in the [documentation index](README.md#how-far-things-have-been-checked).

## Previewing in Studio

| Output | Works on | Loses | Checked |
| --- | --- | --- | --- |
| Controller | Chromium browsers (Chrome, Edge) with a rumble gamepad connected | The Driver Station path; motors differ between models | ▨ Simulated: played on a fake controller in the page |
| Phone vibration | Android browsers. Not Safari, any iPhone browser or Firefox | Strength (one motor, on or off) | ▨ Software-tested: calls accepted by desktop Chrome, which has no motor |
| Sound | Any modern browser | Touch: heard, not felt. For rehearsing timing | ▨ Software-tested: played through Web Audio, not listened to |
| Screen only | Any modern browser | Touch: seen, not felt | ▨ Software-tested: desktop and phone layouts |

Details of each output, its timing and the four facts Studio reports: [Haptic preview](preview.md).

## On the robot

| Part | Works with | Limits | Checked |
| --- | --- | --- | --- |
| Exported Java (FTC SDK) | FTC SDK 7 or newer, `runRumbleEffect` | One effect at a time per gamepad | ▨ Software-tested: compiled against RobotCore 12.0.0, not run on a robot |
| SIGNAL Core | Copied into TeamCode; FTC SDK 7 or newer | Developer preview | ▨ Software-tested: unit tests with a fake clock and gamepads, not run on a Control Hub |
| Gamepads | Sony DualShock 4, Sony DualSense, Xbox controllers | The Logitech F310 has no rumble motors | □ Not tested: no pattern felt on a physical controller |

## Getting to "physically verified"

The [hardware validation checklist](research/hardware-validation-checklist.md) is the procedure; a completed [report](research/hardware-validation-report.md) is the evidence. Only after a report records what a person felt should a row above, and `support.ts`, move to ■.
