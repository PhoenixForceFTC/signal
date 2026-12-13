# SIGNAL tactile vocabulary

Six patterns for common FTC robot states, built to be told apart. They are a starting point to test with drivers, **not** a validated set: no driver has been tested on them, and none has been felt through SIGNAL Core on an FTC controller.

| Where | What |
| --- | --- |
| [`spec/v1/vocabulary/`](../../spec/v1/vocabulary/) | The patterns as specification v1 files. Import any of them in Studio with **Import JSON** |
| Studio, step 01 | The **FTC vocabulary** group in the pattern picker |
| SIGNAL Core | `org.labs10100.signal.Vocabulary`: `ACQUIRED`, `RELEASED`, `READY_TO_SHOOT`, `SHOT_FIRED`, `INTAKE_JAMMED`, `MECHANISM_FAULT`, `ALL` |
| SIGNAL Lab | The patterns used by the recognition and reaction tests |

Tests in both Studio and Core check that the code matches the files, that no two patterns share a rhythm, and that none is longer than 1.5 s.

## Design rules

1. **Rhythm, not strength.** Drivers distinguish *how many* and *how long* far more reliably than *how strong*, especially through gloves, adrenaline and a noisy field. Each pattern is a different sequence of short taps (**dots**, 80 ms) and long pulses (**dashes**, 300 to 400 ms).
2. **Both motors together.** Every step drives both motors at the same power, except the jam stutter, so a controller that responds only to `rumble1` (the SDK sample says this of the Etpark controller) still plays the rhythm.
3. **Short.** The longest is 1.3 s, so feedback finishes before the moment has passed.
4. **Few.** Six at most, and we recommend starting with four. Every extra pattern makes the others harder to learn.
5. **Urgency in the shape.** Warnings are longer and denser than confirmations.

## The patterns

`■` = vibration, `·` = silence, each character about 50 ms.

| Meaning | Name | Shape | Steps (motor1, motor2, ms) | Length | Priority | Cooldown |
| --- | --- | --- | --- | --- | --- | --- |
| Artifact acquired | Acquired | `■■ ·· ■■` dot dot | 1,1,80 · 0,0,100 · 1,1,80 | 260 ms | NORMAL | 500 ms |
| Artifact released | Released | `■■■■■■` dash | 1,1,300 | 300 ms | NORMAL | 500 ms |
| Shooter ready | Ready to shoot | `■■ ·· ■■■■■■■` dot dash | 1,1,80 · 0,0,100 · 1,1,350 | 530 ms | NORMAL | 1000 ms |
| Shot completed | Shot fired | `■■` dot | 1,1,80 | 80 ms | LOW | none |
| Intake jammed | Intake jammed | `▚▚▚▚▚▚ ■■■■■■■■` stutter, buzz | 1,0,50 · 0,1,50 ×3 · 1,1,400 | 700 ms | HIGH | 3000 ms |
| Mechanism fault | Mechanism fault | `■■■■■■ ···· ■■■■■■ ···· ■■■■■■` dash dash dash | 1,1,300 · 0,0,200 · repeated ×3 | 1300 ms | CRITICAL | 5000 ms |

Cooldowns are first guesses to stop a flickering sensor from rumbling repeatedly. Tune them on the robot.

## Each pattern

### Acquired: dot dot

- **Meaning:** the robot now holds an artifact.
- **Trigger:** rising edge of "holding an artifact" (`signal.when(acquired, holding)`). Use a debounced signal if the sensor flickers; the 500 ms cooldown is a backstop, not a fix.
- **Could be confused with:** *Shot fired* (one dot versus two), especially when the driver is busy. This is the pair most likely to be confused.

### Released: dash

- **Meaning:** an artifact left the robot without a shot (dropped, ejected or outtaken).
- **Trigger:** "holding" changes from true to false **while the robot is not firing**. A shot is reported as *Shot fired* instead; reporting both would double-buzz every shot.
- **Could be confused with:** the first dash of *Mechanism fault*, until the second dash arrives 500 ms later; the end of *Ready to shoot*.
- **Recommendation:** optional. Many drivers can see a release. Leave it off until the core four are learned.

### Ready to shoot: dot dash

- **Meaning:** the shooter is at speed and aimed: the driver can fire.
- **Trigger:** rising edge of "shooter ready". The 1000 ms cooldown stops a shooter that hovers at the threshold from repeating it.
- **Could be confused with:** *Released* (both end with a dash); *Acquired* if the driver attends only to the start.

### Shot fired: dot

- **Meaning:** a shot was completed.
- **Trigger:** each increase of a shot counter (`signal.trigger(shot)`), not a level.
- **Priority LOW**, so any other feedback interrupts it. A shot counted while the previous tap is still playing (within 80 ms) is dropped as a duplicate; later ones wait for SIGNAL's 100 ms gap, or are dropped if that wait passes 500 ms. Rapid bursts therefore give fewer taps than shots, which is acceptable for a confirmation.
- **Could be confused with:** *Acquired*.
- **Recommendation:** optional, and best on the operator's gamepad if the operator fires.

### Intake jammed: stutter, then buzz

- **Meaning:** the intake is stuck. Reverse or clear it.
- **Trigger:** rising edge of the team's existing jam detection (for example motor current above a threshold for a set time). SIGNAL does not detect jams itself.
- **Priority HIGH:** interrupts confirmations, never a fault.
- **Could be confused with:** on a controller where only motor 1 works, the left-right stutter becomes a 50 ms on/off flicker, which may feel like fast dots. The long buzz at the end should still set it apart. Check this on each controller model.

### Mechanism fault: dash dash dash

- **Meaning:** something on the robot needs the drivers' attention now: look at the robot or the Driver Station.
- **Trigger:** rising edge of a fault the robot code already detects (stall, disconnected device, limit reached).
- **Priority CRITICAL:** nothing interrupts it.
- **Could be confused with:** *Released* for its first 300 ms.
- **Safety:** this is a notification, **not a safety mechanism**. It does not stop anything. Robot safety must never depend on a driver feeling a rumble; keep the robot's own limits, stall protection, timeouts and the Driver Station stop.

## Recommended starting set

**Acquired, Ready to shoot, Intake jammed, Mechanism fault.** These four share no shape, cover the states a driver cannot easily see, and differ in urgency. Add *Shot fired* and *Released* only if the recognition test shows drivers can still tell all of them apart.

## What has to be measured before relying on these

- Recognition accuracy and the confusion matrix with real drivers, using SIGNAL Lab's recognition test, on the controllers the team uses.
- Whether 80 ms dots are felt reliably through the Driver Station, and whether the 100 ms silences are clear (hardware checklist, section C).
- Whether drivers still recognise the patterns during a match, not just at a desk.
