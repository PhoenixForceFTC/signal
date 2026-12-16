# SIGNAL documentation

Start in Studio; everything else is here when you need it.

| | Read this | When |
| --- | --- | --- |
| **01 Make a pattern** | [Interaction design](interaction-design.md), [SIGNAL Learn](learn.md) | Using SIGNAL Studio. New to it? **Help → Learn SIGNAL** in Studio |
| **02 Feel it** | [Haptic preview](preview.md), [Spatial view](spatial-view.md), [Hardware support](hardware.md) | Playing a pattern in the browser, and what each output can and cannot show |
| **03 Put it on the robot** | [Studio to Core](core/studio-to-core.md), [Installing SIGNAL Core](core/installation.md), [Core API](core/api.md), [Troubleshooting](core/troubleshooting.md) | Exporting Java and calling it from an OpMode |
| **Reference** | [Architecture](architecture.md), [`spec/v1`](../spec/v1/) | Changing SIGNAL itself |
| **Design** | [Creative direction](design/direction.md), [Design system](design/system.md), [Landing page direction](design/landing.md), [Studio audit](design/audit/README.md), [Verification](design/verification.md), [Polish handoff](design/polish-handoff.md) | How SIGNAL looks, and why |
| **Research (internal)** | [Research overview](research/README.md), [SIGNAL Lab](research/lab.md) | Testing whether SIGNAL helps drivers. Not needed to use SIGNAL |

## How far things have been checked

Every document says which of these applies, and never claims more:

| Mark | Means |
| --- | --- |
| □ **Not tested** | Written, nothing more |
| ▨ **Simulated** | Run against a fake: a page controller, a fake clock or gamepad |
| ▨ **Software-tested** | Automated tests, compilation, or a browser that accepted the call |
| ■ **Physically verified** | Felt by a person on real hardware, with the record in [research](research/) |

**Nothing in SIGNAL is physically verified yet.** See [Hardware support](hardware.md).
