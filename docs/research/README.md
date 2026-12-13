# SIGNAL research

Phase 005 moves SIGNAL from software toward evidence. The question is whether tactile feedback measurably helps FTC drivers. **That question is open: no hardware test and no driver study has been carried out yet.**

## Documents

| Document | Purpose |
| --- | --- |
| [Readiness audit](readiness-audit.md) | What was checked before hardware testing, the verification status of each subsystem, and what was fixed |
| [Hardware validation checklist](hardware-validation-checklist.md) | The printable procedure for the validation OpMode, separating software dispatch from what a person felt |
| [Hardware validation report](hardware-validation-report.md) | Template for recording a completed checklist |
| [Tactile vocabulary](tactile-vocabulary.md) | The six FTC patterns: meaning, timing, priority, triggers and likely confusions |
| [SIGNAL Lab](lab.md) | The recognition and reaction tests, data, and what the times mean |
| [Driver experiment protocol](driver-experiment-protocol.md) | The A/B study: approvals, design, measures, analysis plan, consent template |
| [Eyes on the Field](eyes-on-the-field.md) | The technical report template, results pending |
| [`data/driver-study-template.csv`](data/driver-study-template.csv) | The run log format for the driver study |

Code: [`examples/core/SignalHardwareValidationOpMode.java`](../../examples/core/SignalHardwareValidationOpMode.java), [`examples/daisy/`](../../examples/daisy/), [`spec/v1/vocabulary/`](../../spec/v1/vocabulary/), [`studio/src/lab/`](../../studio/src/lab/).

## Where things stand

| | Status |
| --- | --- |
| Validation OpMode | Written; compiles against FTC SDK 12.0.0; **never run** |
| DAISY integration example | Written against placeholder interfaces; tested on a computer with fake gamepads; compiles against the SDK; **not connected to DAISY** |
| Tactile vocabulary | Defined and tested for consistency in Studio and Core; **not tested with drivers or on controllers** |
| SIGNAL Lab | Working in the browser; checked by automated tests and by a scripted walk-through with sound output; **not used with participants**, never driven a physical controller |
| Driver experiment | Protocol drafted; **not approved, not run**. The experiment OpMode it needs does not exist yet |
| Technical report | Template only |

## Remaining limitations

- **Nothing is physically verified.** No SIGNAL code has run on a Control Hub, and nobody has felt SIGNAL Core's output through a Driver Station.
- **Disconnection behaviour is unknown.** The SDK source shows how a lost gamepad is marked, but not what happens to rumble sent while it is gone or after it reconnects.
- **Physical vibration onset cannot be measured** by SIGNAL or SIGNAL Lab. All times are from software dispatch.
- **Timing defaults are untested guesses:** 100 ms gap, 500 ms staleness, cooldowns, vocabulary step lengths.
- **Browser playback differs from robot playback.** Lab results do not transfer to the Driver Station path.
- **The driver study needs an experiment OpMode** that must be written and reviewed before any session.
- **DAISY's real state interfaces are not connected.** The adapter's methods are placeholders; mapping them to DAISY's code needs a DAISY programmer and review, and changes to competition code need explicit approval.
- **Small samples.** Any driver study a single team can run is exploratory. SIGNAL Lab reports descriptive statistics only.
- **The Lab screens have no automated UI tests**; their logic does.
