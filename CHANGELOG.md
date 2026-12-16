# Changelog

What changed in each SIGNAL release. A release is a git tag such as `v0.2.0`. Studio, SIGNAL Core and the pattern specification also keep their own version numbers, listed under each release.

## v0.2.0: public beta (not released yet)

The first public release: Studio 0.2, SIGNAL Core 0.1 (developer preview) and pattern specification v1.

### What's in it

- **SIGNAL Studio**, a pattern designer that runs in the browser. Start from 12 presets drawn at their true length, drag a step's top edge for strength and its right edge for length, and undo anything. Patterns are saved in the browser; Export JSON backs them up or shares them.
- **Preview** on a rumble controller (Chrome and Edge), phone vibration (Android browsers), sound, or the screen, beside a 2D or 3D simulation of the controller.
- **Export** as one Java file for the plain FTC SDK (`gamepad1.runRumbleEffect`), or as a pattern for SIGNAL Core.
- **Learn SIGNAL**, a guided first pattern in the real editor, about 90 seconds.
- **The homepage and Start**, a three-question set-up that opens Studio with a pattern ready, with help on connecting a controller.
- **SIGNAL Core**, a Java library copied into TeamCode: edge detection, priorities and cooldowns, so a pattern plays once when something happens.
- **Pattern specification v1** in `spec/`, shared by Studio and Core, with fixtures both test against.
- **SIGNAL Lab**, an experimental research page for running and recording driver trials.
- **A hardware validation kit**: a checklist, a report template and a test OpMode.

### How far it has been checked

- **Software-tested:** Studio's 353 automated tests and Core's unit tests pass. Core, its FTC adapter and every example compile against FTC SDK RobotCore 12.0.0.
- **Checked in a browser** at desktop and phone widths, with mouse and keyboard.
- **Simulated only:** controller playback in the browser, on a fake controller in the page.
- **Not tested yet:** any physical controller, phone vibration motor, Driver Station or robot. [docs/hardware.md](docs/hardware.md) has the details, and changes when a real test happens.
