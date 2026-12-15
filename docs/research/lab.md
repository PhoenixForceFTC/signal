# SIGNAL Lab

SIGNAL Lab is a small, internal research and diagnostics page inside Studio. It runs two perception tests with the [tactile vocabulary](tactile-vocabulary.md), keeps the results in the browser, and analyses them. Open it from **Help → Research → SIGNAL Lab** in Studio, or at `lab.html` next to Studio. It is marked *Experimental*, and nothing in Studio's main screen points to it, so beginners are not sent there.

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

## Page design

Lab shares Studio's design system (paper, ink, Manrope and JetBrains Mono, square corners) but is laid out as a research page rather than an instrument:

- **Masthead:** the SIGNAL glyph, "SIGNAL Lab", an *Experimental* tag and "Back to Studio".
- **Protocol first:** consent and the meaning of the times sit at the top of every visit, as two ruled notes.
- **Numbered chapters with side heads:** 01 New session (or Sessions, on the results tab), 02 Compare conditions, 03 Driver experiment. The side head names the chapter, says what it is for, and says where its data comes from. One column on narrow screens.
- **Tables:** mono uppercase column heads, numbers right-aligned in tabular figures, a heavier rule under the head, data problems above zero in the error colour.
- **Charts are ink only.** Signal orange means "live" across SIGNAL, so Lab does not use it for data or warnings.

### Measured or synthetic, at a glance

Every chapter that shows data says where it comes from, with a mark that does not depend on colour:

| Data | Mark |
| --- | --- |
| Measured | a solid ink square and **MEASURED** in the side head |
| Synthetic | a hatched square and **SYNTHETIC** in the side head, a hatched band down the whole chapter's edge, and a hatched "Synthetic data. Never report it as a result." banner |

The band runs down the chapter, so a screenshot of any part of a synthetic chart or table still carries the warning. The opened session's heading repeats its label.

### Charts

| Chart | Shows | Why this form |
| --- | --- | --- |
| **Paired dots** (Compare conditions; Driver experiment miss rate) | one row per participant: a hollow dot for the first condition, a filled dot for the second, joined by a line, with B − A at the end of the row | the comparison is within each participant, so each person is read against themselves, not as a group mean |
| **Confusion heat map** | each cell shaded by its share of the row (what was presented); correct answers outlined | confusions stand out wherever they are, not only the correct diagonal |
| **Response-time histogram** | thin ink bars per 50 ms bin | unchanged |

The tables stay under every chart: they are the exact values and the accessible view. Hovering a chart row shows its values, and each chart has a text description for screen readers. Charts redraw at the real width of their column, so their text stays at its set size on phones.

## Audit, Stage 6.3 (December 2026)

What was already right, and kept: the consent and timing notices, anonymous codes, seeded and balanced trial orders, data problems reported rather than fixed, descriptive statistics only, the measured/synthetic split, and exports that carry their source in the file name.

What was changed, without adding research features:

| Problem | Change |
| --- | --- |
| Lab was linked beside the output lamp in Studio's masthead, in front of every beginner | moved to **Help → Research**, tagged *Experimental* |
| Lab's masthead did not look like part of SIGNAL, and said "Internal tool" | glyph, *Experimental* tag, plain tagline |
| One long column; headings of different sizes; results, comparison and driver study looked like one block | numbered chapters with side heads |
| Synthetic data was marked by one orange-bordered banner at the top of the list, out of sight once scrolled, and orange means "live" elsewhere | hatched provenance marks on every data chapter and the session detail; banner in ink |
| Within-participant comparisons were tables only, so the direction of change per participant was hard to see | paired-dot charts above the tables |
| The confusion matrix shaded only the diagonal | heat map by share of row |
| Numbers left-aligned in proportional type | right-aligned tabular figures |
| Small form controls (about 30 px), and the participant field's button overflowed | 44 px controls; the field spans two columns |
| The comparison asked for condition names with no hint of what exists | suggestions from the sessions shown, and a note when nothing matches |

Not changed: what Lab measures, how it plans trials, the analysis and the export formats.

## Before testing people

Read the [driver experiment protocol](driver-experiment-protocol.md): mentor approval and informed consent come first, including for a quick recognition test.

## Limitations

- Browser timing, not hardware timing (above).
- Desktop Chrome or Edge with a gamepad is the main supported setup. Phone vibration is one motor, on or off, and only on Android browsers. Sound is for rehearsing the procedure only and is labelled as such.
- Local storage can be cleared by the browser. Export after every session.
- No automated tests cover the Lab screens themselves; the logic behind them (planning, randomisation, validation, analysis, export, chart scales) is tested. The redesigned screens were checked with scripted runs in headless Chrome, not with researchers.
