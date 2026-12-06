# SIGNAL.
An open-source haptic feedback toolkit for FTC. Design, customize, and integrate intuitive robot-to-human feedback.

**Feel what your robot knows.**

Drivers watch the field, not the Driver Station screen. A controller that rumbles differently for "target locked" and "endgame" tells them what the robot knows without making them look away. SIGNAL aims to make that easy for every FTC team, whatever their programming experience.

SIGNAL is LAB–001 from 10100 Labs, an initiative of FTC Team 10100, Phoenix Force.

## Status

| Part | State |
| --- | --- |
| SIGNAL Studio, the browser pattern designer | Working, version 0.2 |
| Pattern specification | Version 1 |
| SIGNAL Core, the Java library | Not started |

What has been checked:

- **Automated tests:** pattern validation, transforms, undo history, timeline maths, presets, storage, Java export, and preview conversion, capability detection, scheduling and cancellation.
- **Compiled:** exported Java, against the FTC SDK 12.0.0 RobotCore API.
- **In a browser:** the editor at desktop, tablet and phone widths, with mouse and keyboard. Touch was not tested on a real device.
- **Simulated only:** browser controller playback, using a fake controller in the page. Phone vibration was checked only as calls accepted by desktop Chrome, which has no motor. Sound was played through Web Audio but not listened to.
- **Not tested yet:** any physical controller, phone vibration motor, Driver Station or robot.

## Run Studio

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
cd studio
npm install
npm run dev
```

Open the address it prints. Studio has no server and no accounts. Saved patterns stay in your browser, so use **Export JSON** to back them up or share them.

## Put a pattern on your robot

1. **Choose** a preset, or start a new pattern.
2. **Shape** it. Drag a step's top edge to change its strength and its right edge to change its length, or type exact values.
3. **Export** it. Choose **Copy Java** and save it as a new file in `TeamCode/src/main/java/org/firstinspires/ftc/teamcode/`.
3. Call it once when something happens:

```java
gamepad1.runRumbleEffect(TargetLockedRumble.EFFECT);
```

[`examples/`](examples/) has a complete OpMode. Custom rumble effects need FTC SDK 7.0 or newer and a controller with rumble. The Logitech F310 has none.

## Repository

| Folder | Contents |
| --- | --- |
| [`studio/`](studio/) | Web application: React, TypeScript, Vite |
| [`spec/`](spec/) | The pattern format shared by Studio and Core |
| [`core/`](core/) | Reserved for the Java library |
| [`examples/`](examples/) | FTC integration examples |
| [`docs/`](docs/) | [Architecture and notes for the Core developer](docs/architecture.md), [haptic preview](docs/preview.md) |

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

`npm run build` also type checks. GitHub Actions runs all three on every pull request.

## License

[MIT](LICENSE)
