# Eyes on the Field: Evaluating Tactile Feedback in Competitive Robotics

**10100 Labs Technical Report LAB–001-TR1** · Phoenix Force, FTC Team 10100

**Status: TEMPLATE. RESULTS PENDING.** No hardware validation or driver study has been carried out. Every section marked *Pending* must stay empty until real measurements exist. Do not fill pending sections with estimates, expectations or synthetic data.

| | |
| --- | --- |
| Authors | (names or initials, with roles) |
| Mentor review | (initials, date) |
| Version | 0.1 (template) |
| SIGNAL commit | |
| Protocol | [Driver experiment protocol](driver-experiment-protocol.md), version and frozen commit |

---

## Abstract

*Pending.* About 150 words, written last: the question, what was built, what was measured with how many drivers, the primary outcome result with its numbers, and the main limitation. If the study found no difference, say so.

## 1. Research question

During a match an FTC driver watches the field, not the Driver Station screen. Robot states that matter to the driver, such as "an artifact is loaded" or "the intake is jammed", are often visible only on the robot or the screen.

**Question:** when a driver is busy driving, does adding tactile (vibration) feedback through the gamepad change how many robot-state notifications they miss?

**Primary outcome:** miss rate, as defined in the protocol before any data was collected.

## 2. Background

Write this section from sources you have read, and cite them. Suggested topics, to be researched rather than assumed:

- How FTC drivers currently learn robot state (visual indicators, telemetry, sound, drive-coach calls).
- Prior work on vibrotactile notifications and on tactile "icons" (patterns that carry meaning), and what it found about how many patterns people can learn and which properties (rhythm, duration, intensity) they distinguish best.
- Prior work on haptic feedback for teleoperation and on attention and workload while driving or operating machines.
- What the FTC SDK provides: `Gamepad.RumbleEffect`, the controllers teams use, and their limits.

State clearly what is known from the literature and what this project assumed.

## 3. SIGNAL architecture

Summarise from the repository; link rather than repeat.

- **Pattern specification v1** ([`spec/`](../../spec/)): a JSON format shared by every part of SIGNAL, checked by the same fixtures in TypeScript and Java.
- **SIGNAL Studio** ([`studio/`](../../studio/)): a browser editor that exports patterns as FTC Java or JSON.
- **SIGNAL Core** ([`core/`](../../core/)): a Java runtime for FTC OpModes. Events fire on condition changes; a per-gamepad scheduler applies priorities, cooldowns, duplicate suppression, a gap between patterns and a 500 ms staleness limit; nothing blocks the robot loop and loop-time errors are contained.
- **Tactile vocabulary** ([tactile-vocabulary.md](tactile-vocabulary.md)): six rhythm-based patterns.
- **SIGNAL Lab** ([lab.md](lab.md)): recognition and reaction tests and local analysis.

Include one diagram of the data flow from robot state to vibration, marking which steps are verified in software and which physically.

## 4. Hardware and software configuration

*Pending, from the session records.*

| Item | Value |
| --- | --- |
| Robot and software build | |
| Robot Controller and Driver Station | |
| FTC SDK version | |
| Controller model(s), connection | |
| Experiment OpMode commit | |
| SIGNAL settings (gap, maximum delay, cooldowns) | |

## 5. Experimental methodology

Summarise the [protocol](driver-experiment-protocol.md): within-subject design, counterbalanced AB/BA order, practice runs, the task, notification schedules, measures, and the analysis plan. Note every deviation from the frozen protocol.

**Approvals:** state that mentor approval and informed consent (with guardian consent for minors) were obtained before testing, and any organisational permission. *Pending.*

## 6. Results

### 6.1 Hardware validation

*Pending.* Summarise the completed [hardware validation report(s)](hardware-validation-report.md): which checks passed, which failed, and controller-specific findings. Separate software dispatch from what testers felt.

### 6.2 Pattern recognition (SIGNAL Lab)

*Pending.* Per participant accuracy, the pooled confusion matrix, and which pairs were confused. Number of participants and trials, and how many trials were excluded and why.

### 6.3 Driver experiment

*Pending.*

- Participants: number, order groups, runs excluded (practice, technical failure).
- **Primary outcome:** a table of every participant's miss rate in A and in B and the difference; then the number of pairs, the mean and median difference, and how many did better with B, with A, or the same.
- Secondary outcomes: the same layout.
- Order effects (exploratory): mean difference in the AB and BA groups.
- Preferences and summarised comments.

Report every participant. Do not report p-values. Mark any figure that is based on fewer than all participants.

## 7. Limitations

Keep this section whatever the results. Start from this list and add to it:

- Small sample of drivers from one team; results may not apply to other drivers, robots or games.
- Not blinded: drivers know when the controller vibrates.
- Learning and fatigue are balanced by counterbalancing, not removed.
- The task is a practice drill, not a match.
- Browser timing in SIGNAL Lab measures from software dispatch, not physical vibration onset.
- Timings on the robot include unknown Driver Station transmission delay.
- The vocabulary was designed by the team, not derived from prior user testing.
- Researchers are also members of the team that built SIGNAL, which is a potential source of bias.

## 8. Discussion

*Pending.* Interpret the results cautiously. Say what the data shows for these drivers, what it does not show, and what alternative explanations exist (for example, more practice in the second condition). If SIGNAL made no difference or made things worse, discuss why that might be.

## 9. Future research

Candidates, to be updated after the results:

- A larger study across several teams, with a pre-registered analysis.
- Measuring physical vibration onset with a sensor, to separate system delay from human reaction time.
- Testing the vocabulary during real matches.
- Comparing tactile with audio or visual-only notification.
- Long-term learning: whether drivers keep recognising patterns over a season.

## 10. Reproducibility

To repeat this work:

1. Check out the SIGNAL commit listed above.
2. Run the automated checks: `npm test`, `npm run lint`, `npm run build` in `studio/`; `./gradlew check` in `core/`.
3. Complete the [hardware validation checklist](hardware-validation-checklist.md) with your controllers.
4. Follow the [driver experiment protocol](driver-experiment-protocol.md), including approvals and consent.
5. Record runs in [`data/driver-study-template.csv`](data/driver-study-template.csv) and analyse them in SIGNAL Lab.
6. Publish anonymised data only with participants' agreement.

## Acknowledgements

*Pending.*

## Appendix: data availability

*Pending.* Where the anonymised data can be found, if participants agreed to publication.
