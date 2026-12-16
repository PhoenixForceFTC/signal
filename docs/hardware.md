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

## Connecting a controller

Studio and Start show these steps under **How do I connect a controller?** (from `studio/src/components/ControllerHelp.tsx`); change both together.

**To feel a preview on this computer**

1. Open SIGNAL in Chrome or Edge. Safari and Firefox cannot rumble a controller.
2. Plug the controller in with a USB cable, or pair it over Bluetooth in the computer's settings. DualShock 4, DualSense and Xbox controllers have rumble motors; the Logitech F310 does not.
3. Press any button on the controller. Browsers keep a controller hidden until one is pressed.
4. Keep the window in front and press Play. The output next to Play changes to Controller.

**On the robot**

1. SIGNAL never connects to the robot. It gives you a Java file.
2. Save that file in TeamCode, then build and install as usual.
3. Plug the controller into the Driver Station and press Start + A for gamepad 1, or Start + B for gamepad 2 (Options + Cross or Options + Circle on a PlayStation controller).
4. When the OpMode plays the pattern (`gamepad1.runRumbleEffect`), the Robot Controller sends it to the Driver Station, which rumbles the controller. No extra pairing or wiring.

## Getting to "physically verified"

The [hardware validation checklist](research/hardware-validation-checklist.md) is the procedure; a completed [report](research/hardware-validation-report.md) is the evidence. Only after a report records what a person felt should a row above, and `support.ts`, move to ■.
