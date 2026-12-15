# Haptic preview

How Studio lets you feel, hear or see a pattern without an FTC robot, and how to add new outputs.

Browser preview is an aid to design. It is not the robot. A controller rumbled by a browser does not go through the Driver Station, and phones, speakers and screens are only stand-ins for a controller.

## Outputs

The **On** menu beside Play (in 03 Experience) picks one output. The screen always plays as well, and it is what you get when the chosen output cannot play.

| Output | Keeps | Loses | Browser API |
| --- | --- | --- | --- |
| Controller | Timing, strength, both motors | The Driver Station path. Motors differ between controller models | Gamepad API, `vibrationActuator.playEffect("dual-rumble")` |
| Phone vibration | Timing of pulses and pauses | Strength (any power above 0 vibrates fully), the two motors | Vibration API, `navigator.vibrate` |
| Sound | Timing, strength as loudness, both motors as two tones | Touch: it is heard, not felt | Web Audio |
| Screen only | Timing, strength and motors as drawn bars | Touch | `requestAnimationFrame` |

**Auto** picks a controller with rumble if one is connected, then phone vibration on touch devices that have the API, then the screen. It never picks Sound, so Studio never makes noise unasked. The choice is remembered in the browser.

Intensity and Speed apply to every output, because each one receives the pattern as it would be exported. Phone vibration cannot show Intensity, since it has no strength.

## Four separate facts

Studio never reports one "works" flag. For the chosen output it shows:

| Fact | Meaning | Where it comes from |
| --- | --- | --- |
| **API** | The browser has the API this output needs | Feature detection |
| **Hardware** | What the browser reports about the device: found (with its name), none found, no rumble, or cannot be detected | Gamepad list. Vibration and speakers cannot be detected by any browser API |
| **Playback** | Not played yet, Requested, Browser accepted, Refused, or Disconnected | The API's own answer: `vibrate()` returning true, a `playEffect` promise resolving, the AudioContext running |
| **Felt** | Whether you felt it, as you answered | Only you. After a controller or vibration preview, Studio asks "Did you feel it?" |

"Browser accepted" does not mean a motor moved. Desktop Chrome, for example, accepts `navigator.vibrate` and returns true with no motor in the computer. The Felt answer is kept for the page session, per output and device name, and is never saved or sent anywhere.

## Playback rules

- **One at a time.** Play stops any playback before starting. Every scheduled task and every output listens to one abort signal per playback, so Stop cancels all of them at once.
- **Explicit user action.** Playback starts only from the Play button or the Space key. If Play is ever called without a click or key press (checked with `navigator.userActivation` where the browser has it), only the screen plays. Edits stop playback and never start it.
- **Stops when the page is inactive:** when the tab is hidden or the page is left, and when the output is changed.
- **Controller disconnects** stop the rumble, keep the screen playing and say so.
- **Unsupported outputs** fall back to the screen with a sentence saying why.

## Timing

Each step is scheduled from the moment Play was pressed, not from the step before, so delays never add up. A step that is already due runs at once, so the first step starts inside the click or key press.

| Output | How timing is kept | Known limits |
| --- | --- | --- |
| Controller | A page timer per step. A step that starts late is shortened by the delay, so the next step stays on time | Timer jitter of a few milliseconds. Chromium refuses effects over 5 seconds, so longer steps are split. Browsers stop reporting gamepads in background tabs |
| Phone vibration | One `vibrate()` call with the whole pattern; the device does the timing | Chromium caps each entry at 10 seconds (longer pulses are split with 0 ms gaps) and a list at 99 entries (longer lists are cut, and Studio says so). Neighbouring pulses are joined, since strength cannot change |
| Sound | Every change scheduled up front on the audio clock | Starts up to the audio output latency after the playhead. Changes are smoothed over a few milliseconds to avoid clicks |
| Screen | One update per screen frame | About 16 ms resolution at 60 Hz |

In a simulated test in Chromium (a fake gamepad object in the page), the three effects of "Double tap" were sent at 0, 85 and 170 ms against a target of 0, 80 and 170 ms.

## Code

| Location in `studio/src` | Job |
| --- | --- |
| `domain/playback.ts` | Pure conversions: controller segments, vibration lists, tone changes |
| `preview/types.ts` | Output ids, capabilities, delivery states and the adapter interface |
| `preview/capabilities.ts` | Detection from a snapshot of what the browser reports, Auto and fallback rules |
| `preview/engine.ts` | Scheduling, cancellation, no overlap, state for the interface |
| `preview/adapters/` | One file per output |
| `preview/browser.ts` | The only file that touches real browser APIs |
| `preview/usePreview.ts` | Connects the engine to React |
| `components/PreviewOutput.tsx` | The selector and the four facts |

### Adding an output

An output is an object with an `output` id and one method:

```ts
play(pattern: Pattern, context: AdapterContext): void
```

`context` gives `schedule(atMs, task)`, `elapsedMs()`, `report(delivery, detail)` and an abort `signal`. An adapter must stop all output when the signal aborts, must not throw, and must report only what its API actually said. Then:

1. Add the id to `OutputId` and `OUTPUT_INFO`, with an honest one-line limit.
2. Add detection to `detectCapabilities`. Use `hardware: "unknown"` when the API cannot tell.
3. Construct it in `createBrowserEngine`, with its browser API passed in so tests can pass a fake.
4. Test it through a real `PreviewEngine` with `fakeClock`, as `adapters/adapters.test.ts` does.

## Future: native Apple companions

Research only. Nothing here is built, and nothing here was tested on a device. Apple does not let web pages drive the iPhone Taptic Engine or the Mac trackpad, and WebKit does not implement the Vibration API. Studio deliberately does not use workarounds such as triggering the system tap of a hidden iOS switch control: it is undocumented, only gives single taps on direct touches, and could stop working in any update.

The API details below come from Apple's documentation as remembered at the time of writing. Check them against the current documentation before building.

A companion would be a small native app that reads SIGNAL pattern JSON (spec v1), the same contract as SIGNAL Core. In Studio it would be one more adapter.

### iPhone: Core Haptics

- `CHHapticEngine` plays patterns on the Taptic Engine. Check `CHHapticEngine.capabilitiesForHardware().supportsHaptics` first: iPhone 8 and later support it, while iPads and older iPhones do not.
- A pattern is a list of `CHHapticEvent`s. A step becomes a `.hapticContinuous` event with the step's start time and duration. Pauses become gaps. Apple limits continuous events to 30 seconds, which is above SIGNAL's 10 second step limit.
- Each event has `.hapticIntensity` and `.hapticSharpness`, both 0 to 1. There is one actuator, not two motors, so a translation is needed. A reasonable starting point: intensity is the stronger of the two motor powers, and sharpness leans higher when motor 2 (the light, high-frequency motor) dominates. This must be tuned by feel and documented as an approximation.
- The engine is stopped when the app goes to the background, and must be restarted through its `stoppedHandler` and `resetHandler`.
- `GCController.haptics` (iOS 14 and macOS 11 and later) gives a `CHHapticEngine` for a connected game controller, with localities such as left and right handles. A native app could therefore rumble both motors of a PlayStation or Xbox controller. Whether this matches the browser or Driver Station feel needs testing.

### Mac: NSHapticFeedbackManager

- `NSHapticFeedbackManager.defaultPerformer.perform(_:performanceTime:)` plays one of three fixed patterns (`.generic`, `.alignment`, `.levelChange`) on a Force Touch trackpad.
- There is no strength, no duration and no continuous feedback, and the API gives no confirmation that anything was felt. The user feels it only while touching the trackpad, and can turn haptic feedback off in System Settings.
- So a Mac preview could only show rhythm: one tap at the start of each pulse, perhaps repeated taps for long pulses. It should be labelled "Rhythm only" in the same way phone vibration is labelled "Timing only". Whether repeated taps blur together needs a physical test.

### Getting a pattern to the companion

No server is needed. Options, simplest first:

1. **Open the JSON file.** Studio already exports `.signal.json`. Share it to the phone by AirDrop or Files, and the app plays it.
2. **A link or QR code.** A 64-step pattern fits in a URL, so Studio could show a QR code or link that opens the companion through a custom URL scheme or universal link.
3. **Local network.** Real-time control from Studio would need the companion to run a local server. This adds pairing, security and reliability problems, and is not recommended without a clear need.

With options 1 and 2 the companion does the timing natively and Studio can only report "Requested". Felt still comes only from the user.

### What a companion would need verified

- That `supportsHaptics` and controller haptics behave as documented on the devices teams actually use.
- The intensity and sharpness mapping, by feel, against a real FTC controller.
- Mac tap rates that stay distinguishable.
- That App Store or TestFlight distribution is acceptable to the team. It needs an Apple developer account.
