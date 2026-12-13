# SIGNAL Lab

SIGNAL Lab is a small, internal research and diagnostics page inside Studio. It runs two perception tests with the [tactile vocabulary](tactile-vocabulary.md), keeps the results in the browser, and analyses them. Open it from the **SIGNAL Lab** link in Studio's header, or at `lab.html` next to Studio.

It is deliberately separate from the pattern editor: its own page, its own code (`studio/src/lab/`), and a test that fails if the editor ever imports it.

## What it does

| Tool | What happens | Recorded |
| --- | --- | --- |
| **Pattern recognition** | Lab plays a pattern; the screen shows nothing about it. The participant picks its meaning from a list (keys 1 to 6, or 0 for "Not sure") | Pattern presented, answer, correct or not, time from dispatch to answer |
| **Reaction time** | After a random wait, Lab plays a pattern. The participant presses Space, any controller button, or the big on-screen button as soon as they feel it | Wait, time from dispatch to press, early presses, misses |
| **Results and data** | Per-session summaries, confusion matrices, response-time distributions, data problems, within-participant comparison of two conditions | |
| **Driver experiment** | Reads the run log from the [driver experiment](driver-experiment-protocol.md) as CSV and compares each driver with themselves | |

Practice trials come first and are never analysed. In the recognition test, practice trials show the right answer afterwards; test trials do not.

## Randomisation

- Each session has a **seed**, saved with its data. The same seed and settings always produce the same trial order, so the order can be checked later. Leave the seed empty for a random one.
- Recognition: every chosen pattern appears the same number of times, shuffled so that no pattern comes more than twice in a row.
- Reaction: patterns are balanced and shuffled the same way; each wait is drawn uniformly from the range (default 1.5 to 4 s, at least 1 s wide) on a 10 ms grid.

## What the times mean, and what they do not

**Response times are measured from software dispatch, not from physical vibration.** Lab records `performance.now()` just before asking the browser to play, and the input event's own timestamp when the participant responds. The difference includes:

- the browser's scheduling and its Gamepad or Vibration API,
- Bluetooth or USB transmission to the controller,
- the motor spinning up until it can be felt,
- the participant's actual reaction.

Lab cannot separate these. The hidden delay probably differs between browsers, controllers and connections, so **compare times only within the same setup**, and never compare Lab times with times measured on a robot. Gamepad-button responses are polled once per display frame, so they are about 16 ms coarser than keyboard or pointer responses; the input method is recorded per trial.

Lab also records what the browser reported for each dispatch (`accepted`, `rejected`, ...). `accepted` means the browser took the request, not that anything vibrated. Trials the browser rejected are flagged as data problems.

**Lab's browser playback is not the FTC Driver Station path.** The same controller may feel different when driven by a Robot Controller.

## Data

Stored in this browser's local storage until exported. There is no server, account, analytics or cloud service.

| Field | Notes |
| --- | --- |
| Participant code | Anonymous, such as `P07`. Lab refuses anything that is not 1 to 3 letters and 1 to 4 digits, so names and emails cannot be entered. Keep the key linking codes to people on paper, with your mentor, never in Lab |
| Condition | A short label, such as `A`, `B` or `pilot` |
| Controller model | Chosen from a list. Lab never stores the browser's gamepad ID string, which can identify a device |
| Seed, settings, start time | For reproducibility |
| Per trial | Number, practice flag, pattern id, wait, response, correct, response time, status (`ok`, `early`, `timeout`, `aborted`), input method, browser delivery report |
| Participant comments | Optional. Ask participants not to include personal details |

**Exports:** trials as CSV (one row per trial), sessions as JSON (re-importable), and a summary JSON. Text cells that a spreadsheet would treat as a formula are prefixed with an apostrophe.

## Measured and synthetic data

Every session is labelled `measured` or `synthetic`. **Synthetic** sessions are made up, for trying the screens; they are generated with no difference between conditions, carry participant codes starting `SYN`, and are shown under their own tab with a warning. Measured and synthetic data are never analysed together. Never report synthetic data as a result.

## Analysis

Descriptive only: counts, accuracy, mean, median, sample standard deviation, range, histograms, confusion matrices, within-participant differences and percentage changes. **No p-values or significance tests**, on purpose: with the handful of participants an FTC team can recruit, they would suggest a certainty the study cannot provide.

**Data problems** are listed, never silently fixed: duplicate or out-of-order trial numbers, unknown patterns or answers, responses under 100 ms (likely anticipations), responses slower than the timeout, inconsistent correct flags, missing responses and rejected dispatches. Trials with problems are left out of timing and accuracy, and the count left out is shown.

Accuracy counts timeouts as wrong. Recognition times use correct answers only.

## Before testing people

Read the [driver experiment protocol](driver-experiment-protocol.md): mentor approval and informed consent come first, including for a quick recognition test.

## Limitations

- Browser timing, not hardware timing (above).
- Desktop Chrome or Edge with a gamepad is the main supported setup. Phone vibration is one motor, on or off, and only on Android browsers. Sound is for rehearsing the procedure only and is labelled as such.
- Local storage can be cleared by the browser. Export after every session.
- No automated tests cover the Lab screens themselves; the logic behind them (planning, randomisation, validation, analysis, export) is tested.
