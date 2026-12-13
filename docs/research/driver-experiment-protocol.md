# Driver experiment protocol

**Does tactile feedback change how well FTC drivers notice robot-state changes?**

**Protocol version:** 1.0 draft · **Status:** not yet approved, no data collected.

This protocol compares the same drivers doing the same task with and without SIGNAL. It is written so that another team could repeat it. Its purpose is to find out whether SIGNAL helps; it does not assume that it does. A result showing no difference, or a worse result with SIGNAL, is a valid and useful finding.

## 0. Before anything else: approvals and consent

**No participant may be tested, including in a pilot, until all of these are done and recorded.**

| Requirement | Record |
| --- | --- |
| Written approval from the team's lead mentor (or coach) for this protocol, this version | Name, date |
| Any permission your school or organisation requires for activities involving student participants | Who was asked, answer, date |
| Informed consent from each participant, and from a parent or guardian for each participant under 18 (see Appendix A) | Signed forms, stored by the mentor |
| Each participant told, in person, that taking part is voluntary, that they may stop at any time without giving a reason, and that **results will never be used to choose drive teams or roles** | Checked on the session sheet |
| This protocol frozen before the first test session (section 9) | Commit hash, date |

Robot safety rules apply as for any practice: a supervising adult present, the field clear of people during runs, and the Driver Station stop within reach of the supervisor.

## 1. Research question and outcomes

**Question.** When a driver is busy driving, does adding SIGNAL's tactile feedback to the robot's usual visual information change how many robot-state notifications they miss?

**Primary outcome (fixed before testing).** The **miss rate**: missed notifications divided by notifications presented, pooled over a driver's test runs in each condition. A notification is missed if the driver does not give the required response within **3 seconds** of it being presented.

**Secondary outcomes.** Task completion time, incorrect responses, successful scoring actions, mental demand, preference, and technical failures (section 6).

The primary outcome is the one the study is designed around and reported first. Secondary outcomes are reported in full but treated as exploratory. Do not promote a secondary outcome to "the main result" after seeing the data.

## 2. Design

- **Within-subject (repeated measures).** Every driver does both conditions, so each is compared with themselves.
- **Condition A:** normal robot operation without SIGNAL (SIGNAL disabled in software: no rumble at all).
- **Condition B:** identical robot operation with SIGNAL enabled.
- **Counterbalanced order.** Half the drivers do A then B (AB), half B then A (BA), assigned by enrolment number before testing: participant 1 AB, 2 BA, 3 BA, 4 AB, 5 AB, 6 BA, and so on (`orderFor()` in `studio/src/lab/driverStudy.ts`). Enrolment order is the order consent forms are received. This balances learning and fatigue across the two conditions.
- **Per condition:** 1 practice run, then 3 test runs. A 5-minute rest between conditions.
- **Expected sample:** however many drivers the team has, typically 3 to 8. This is a small, exploratory study (section 8).

## 3. Participants

- Students who drive or want to drive the team's robot, with at least basic driving experience on it.
- Excluded on the day if unwell or unable to use a controller comfortably.
- Each is given an anonymous code (P01, P02, ...) at enrolment. The key linking codes to names is kept on paper by the mentor, never in the repository or in SIGNAL Lab.

## 4. Equipment and configuration (identical in both conditions)

Record all of these once per session on the session sheet. Change nothing between conditions except the SIGNAL switch.

| Item | Requirement |
| --- | --- |
| Robot | Same robot, same software build (commit hash recorded), same mechanisms, battery above a recorded voltage at the start of each run |
| Experiment OpMode | A dedicated TeleOp, reviewed before use (section 5). SIGNAL is turned on or off by one configuration value and nothing else differs |
| Controllers | Same physical gamepad for each driver in both conditions; same model for all drivers; recorded |
| Gamepad assignment | Driver always on gamepad 1 |
| Visual information | The same in both conditions: the same robot indicators (for example lights) and the same Driver Station telemetry, or none. **SIGNAL adds to visual information; it must not replace it in condition B** |
| Field | Same field layout, game elements in the same starting positions, same lighting |
| People | Same experimenter role, same instructions read from the script, no coaching during runs |
| Noise | As usual for practice; note anything unusual |

## 5. Task

A standard driving course on the practice field that keeps the driver's eyes busy, for example cycling game elements between two marked zones for a fixed number of cycles. Write the exact course down before testing and do not change it.

During each run the experiment OpMode presents **6 robot-state notifications** at pseudo-random times. Each time is drawn from a fixed, pre-generated schedule; the schedule differs between runs but the **same set of schedules** is used in both conditions (in a different order), so the conditions are equally hard. Notifications use the [tactile vocabulary](tactile-vocabulary.md) states (for example "shooter ready", "intake jammed"), are shown by the robot's normal visual indicators in both conditions, and additionally rumble in condition B.

The driver responds to each notification by pressing a designated response button for that state (for example right bumper for "ready", left bumper for "jammed"), as quickly as they can without crashing.

**The experiment OpMode does not exist yet.** It must be written, reviewed by a second programmer and the mentor, and tested on the bench before any session. It must:

1. Present notifications from the fixed schedules and log each with a timestamp.
2. Log each response button press with a timestamp.
3. Use [`DaisyFeedback`](../../examples/daisy/) or plain SIGNAL Core for haptics, with `enabled` the only difference between conditions.
4. Never let SIGNAL control any mechanism, and keep running if SIGNAL fails.
5. Record task start and completion times.
6. Write the run log to telemetry or the Robot Controller log so it can be copied into the CSV.

It must not be a competition OpMode, and no competition code may be changed for this study without explicit approval and review.

## 6. Measurements

| Measure | How it is collected | Unit / scale | Better is |
| --- | --- | --- | --- |
| **Missed notifications** (primary, as miss rate) | From the OpMode log: notifications with no correct response within 3 s | Count per run; rate = missed ÷ presented | Lower |
| Notifications presented | From the OpMode log | Count per run (normally 6) | — |
| Incorrect responses | From the log: a wrong response button, or a response button with no notification in the previous 3 s | Count per run | Lower |
| Task completion time | From the OpMode log: START to course completion; experimenter stopwatch as backup | Seconds | Lower |
| Successful scoring actions | Counted by a second team member watching, or from video, using a written definition of "successful" | Count per run | Higher |
| Mental demand | NASA-TLX mental demand question, asked once after the last test run of each condition: "How mentally demanding was the task?" marked on a 0–100 line | 0–100 | Lower |
| Preference | Asked once at the end: "Which did you prefer: the first set of runs, the second, or no preference?" Translate to A, B or none | A / B / none | — |
| Technical failure | Any run where a hardware or software fault affected the run (robot disabled, controller disconnect, SIGNAL error, wrong condition). Described in notes | yes / no | — |

Record one row per run in the CSV template [`data/driver-study-template.csv`](data/driver-study-template.csv) (also downloadable from SIGNAL Lab). Mental demand goes on the last test run of each condition; preference on any one row per participant.

**Technical failures:** mark the run, describe it, and repeat it once if time allows (as the next run number). Failed runs are kept in the file and reported, but left out of outcome calculations.

## 7. Session procedure

1. Confirm consent and the voluntary-participation statement (section 0). Note the participant code and order.
2. Read the instructions from the script (Appendix B). Explain the response buttons and show each vocabulary pattern once, with its meaning, using the robot with SIGNAL enabled. Do this for every participant whatever their order, so everyone knows the patterns before condition B.
3. **First condition:** 1 practice run (recorded as `practice`), then 3 test runs. Ask the mental demand question.
4. Rest 5 minutes.
5. **Second condition:** the same.
6. Ask the preference question and invite comments (no personal details).
7. Copy the run log into the CSV. Check the rows before the participant leaves.

The experimenter switches the condition in the OpMode configuration out of the driver's sight. The driver will notice whether the controller rumbles, so the study cannot be blinded; say so in the report.

## 8. Analysis plan (fixed before testing)

Using SIGNAL Lab's **Driver experiment** section, or the same calculations in a spreadsheet:

1. Check the file. Fix nothing silently: every correction is noted in the deviations log.
2. Leave out practice runs and runs with a technical failure; report how many.
3. For each participant and condition: miss rate (pooled), mean task time, incorrect responses per run, scoring actions per run, mental demand.
4. **Report every participant's values in both conditions**, and the difference B − A.
5. Across participants: number of pairs, mean and median of the differences, and how many did better with B, better with A, or the same.
6. Exploratory: mean difference for the AB group and the BA group separately, to look for order effects.
7. Preference counts.

**What not to do.** Do not run significance tests or report p-values for this sample size, do not state that SIGNAL "improves" or "causes" anything, and do not leave out participants or runs except as defined above. With fewer than about 10 drivers, the honest summary is a description of what happened to these drivers, with a clear statement that a larger study would be needed to generalise.

## 9. Freezing the protocol

Before the first session, fill in the blanks below, commit this file, and record the commit hash on every session sheet. Any later change is a deviation and goes in the log.

| Item | Value |
| --- | --- |
| Course description | |
| Response buttons per state | |
| Notification schedules (file or commit) | |
| Experiment OpMode commit | |
| Controller model | |
| Frozen on (date) and commit | |

## 10. Deviations log

| Date | Participant | What differed from the protocol | Why | Effect on data |
| --- | --- | --- | --- | --- |
| | | | | |

## 11. Data handling

- Only anonymous codes appear in data files. The code key stays on paper with the mentor.
- Raw CSV files are kept in the team's private storage, **not** committed to the public repository unless every participant (and guardian) has agreed to anonymous publication.
- Delete a participant's data on request at any time before publication.
- Video, if used to count scoring actions, is deleted after counting unless separate consent was given to keep it.

## Appendix A. Consent form template

> **SIGNAL driver study — information and consent**
>
> Phoenix Force (FTC Team 10100) is testing whether controller vibration helps drivers notice what the robot is doing. You will drive a practice course several times, sometimes with vibration feedback and sometimes without, and answer two short questions. It takes about 45 minutes.
>
> - Taking part is voluntary. You can stop at any time without giving a reason.
> - Your results will **not** be used to decide drive teams or any team role.
> - Your data is recorded under a code, not your name. Only the mentor keeps the list linking codes to names.
> - Results may be shared in a team report or publicly, only in anonymous form.
> - You may ask for your data to be deleted at any time before publication.
> - Normal robot safety rules apply, and a supervising adult is present.
>
> Questions: contact the team mentor.
>
> Participant: I agree to take part. Signature ______ Date ______
>
> Parent or guardian (participants under 18): I agree to my child taking part. Signature ______ Date ______

Adapt the wording to your organisation's requirements; your mentor or school may have its own form, which takes precedence.

## Appendix B. Instruction script (read aloud)

> "You will drive the course on the card [show]. While you drive, the robot will sometimes signal a state: 'shooter ready' or 'intake jammed'. When you notice one, press [button] for 'ready' or [button] for 'jammed' as soon as you can, without stopping driving. Sometimes the controller will also vibrate, sometimes not. There are no trick questions and no good or bad score; we are testing the system, not you. You can stop at any time."
