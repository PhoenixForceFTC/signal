# SIGNAL.
An open-source haptic feedback toolkit for FTC. Design, customize, and integrate intuitive robot-to-human feedback.

**Feel what your robot knows.**

**Try it:** [phoenixforceftc.github.io/signal](https://phoenixforceftc.github.io/signal/). Nothing to install, no account.

Drivers watch the field, not the Driver Station screen. A controller that rumbles differently for "target locked" and "endgame" tells them what the robot knows without making them look away. SIGNAL aims to make that easy for every FTC team, whatever their programming experience.

SIGNAL is LAB–001 from 10100 Labs, an initiative of FTC Team 10100, Phoenix Force.

## Status

| Part | State |
| --- | --- |
| SIGNAL Studio, the browser pattern designer | Working, version 0.2 |
| Pattern specification | Version 1 |
| SIGNAL Core, the Java library | Developer preview 0.1 |
| SIGNAL Lab, research and diagnostics | First version, internal |
| Hardware validation and driver research | Procedures ready; **no hardware test or driver study done yet** ([research](docs/research/)) |

What has been checked:

- **Automated tests, Studio:** pattern validation, transforms, undo history, timeline maths, presets, storage, both Java exports, and preview conversion, capability detection, scheduling and cancellation.
- **Automated tests, Core:** pattern parsing and validation, edge detection, cooldowns, priorities, cancellation, reset, shutdown and two-gamepad isolation, with a fake clock and fake gamepads.
- **Shared:** Studio and Core read every fixture in `spec/v1` the same way, with the same error messages, and have the same presets.
- **Compiled:** exported Java, SIGNAL Core's FTC adapter and every example, against FTC SDK RobotCore 12.0.0.
- **In a browser:** the editor at desktop, tablet and phone widths, with mouse and keyboard. Touch was not tested on a real device.
- **Simulated only:** browser controller playback, using a fake controller in the page. Phone vibration was checked only as calls accepted by desktop Chrome, which has no motor. Sound was played through Web Audio but not listened to.
- **Not tested yet:** any physical controller, phone vibration motor, Driver Station or robot, including SIGNAL Core on a Control Hub. Whether SIGNAL helps drivers at all is an open question; [docs/research](docs/research/) has the plan for finding out.

## Run Studio

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
cd studio
npm install
npm run dev
```

Open the address it prints: that is the homepage. **Start a pattern** asks three questions (the FTC moment, and how your team writes code) and opens Studio with that pattern ready; Studio itself is at `/studio/`. New to haptics? **Help → Learn SIGNAL** walks you through a first pattern in about 90 seconds, in the real editor. SIGNAL Lab, the research page, is under **Help → Research**. Studio has no server and no accounts. Saved patterns stay in your browser, so use **Export JSON** to back them up or share them.

## Use SIGNAL Core

SIGNAL Core plays the right pattern when something happens, with priorities and cooldowns, in a few lines:

```java
Signal signal = new Signal(gamepad1);
signal.register("acquired", Patterns.DOUBLE_TAP);
// every loop:
signal.when("acquired", intake.hasGamePiece());
signal.update();
```

Download it from the [Releases page](https://github.com/PhoenixForceFTC/signal/releases) and see [core/README.md](core/README.md) and the [installation guide](docs/core/installation.md).

## Put a pattern on your robot

1. **Choose** a preset, or start a new pattern.
2. **Customize** it. Drag a step's top edge to change its strength and its right edge to change its length, or type exact values.
3. **Experience** it. Press **Play** (or Space) to feel it on a connected controller, or see it on screen.
4. **Export** it. Choose **Copy Java** and save it as a new file in `TeamCode/src/main/java/org/firstinspires/ftc/teamcode/`.
5. Call it once when something happens:

```java
gamepad1.runRumbleEffect(TargetLockedRumble.EFFECT);
```

[`examples/`](examples/) has a complete OpMode. Custom rumble effects need FTC SDK 7.0 or newer and a controller with rumble. The Logitech F310 has none.

## Repository

| Folder | Contents |
| --- | --- |
| [`studio/`](studio/) | Web application: React, TypeScript, Vite |
| [`spec/`](spec/) | The pattern format shared by Studio and Core |
| [`core/`](core/) | SIGNAL Core, the Java library |
| [`examples/`](examples/) | FTC integration examples |
| [`docs/`](docs/) | [Architecture](docs/architecture.md), [haptic preview](docs/preview.md), [spatial view](docs/spatial-view.md), [SIGNAL Core guides](docs/core/), [research](docs/research/) |

## Develop

Run these in `studio/` before proposing a change:

```bash
npm test
```

```bash
npm run lint
```

```bash
npm run build
```

`npm run build` also type checks. For SIGNAL Core, run this in `core/`. It needs JDK 17 or newer, and an Android SDK to compile against the FTC SDK:

```bash
./gradlew check
```

GitHub Actions runs all of these on every pull request. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to report a problem or propose a change, and [CHANGELOG.md](CHANGELOG.md) lists what each release changed.

## License

[MIT](LICENSE)

SIGNAL is not affiliated with or endorsed by *FIRST*®. *FIRST*® Tech Challenge is a registered trademark of *FIRST*.
