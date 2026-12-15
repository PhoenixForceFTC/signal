# SIGNAL Studio: creative direction (Phase 005.5, Stage 2)

**Direction:** Measured touch.
**Status:** Built in the Phase 005.5 redesign (commit `0e94348`). Not tested with users.
**Visual board:** the "SIGNAL Studio creative direction" design canvas. It has the direction sheet and the desktop at rest, desktop while playing, and phone screens.
**Builds on:** [audit/README.md](audit/README.md) and the 10100 Labs design system (tokens, components, voice). This direction adds no colour, typeface or radius to that system.

## The idea

Studio is a bench instrument for touch. It is one faceplate: a measured scope in the middle, the library rail on the left, the export rail on the right. Everything printed on it is a legend, a label for something you could measure.

**Form follows feedback.** The faceplate stays quiet, paper and ink, until the controller speaks. Then one thing turns orange: the step that's playing, with its playhead and the output lamp. When playback stops, the colour goes with it.

It's approachable because it's honest. Every bar is what the robot will play, every number has a unit, and an untested claim stays marked as untested.

## Eight words, made concrete

| Feeling | On screen |
| --- | --- |
| Precise | Every value is drawn to scale and labelled with its unit. The scope has a graticule. No bar is smoothed. |
| Intentional | One primary action per rail: Play in the middle, Copy Java on the right. Everything else is secondary or behind a key. |
| Approachable | The first screen already holds a pattern you can play. Plain words, 44 px targets, nothing to configure first. |
| Expressive | The pattern is the hero: drawn large, as modules, at true length. Its glyph is the same everywhere it appears. |
| Technical | Mono for anything measurable. Class names, folder paths and timings are shown exactly, ready to paste. |
| Calm | Warm paper, hairlines, no shadows or glow. The screen is still until something is actually playing. |
| Responsive | A press shows on the next frame. A drag shows its exact value under the pointer. Play starts on key-down. |
| Distinctive | The SIGNAL glyph, bit tags, dimension lines and the single lamp: a look only 10100 Labs has. |

## Influences, translated rather than copied

| Source | What we take | What we leave behind |
| --- | --- | --- |
| Teenage Engineering | Printed legends beside every control. Feels like a toy you can't break. | Product shapes, colour-coded knobs, pixel fonts |
| Swiss Style | 12-column grid, flush-left text, numbered sections, hierarchy from size alone | Centred poster drama |
| Ableton | One window with no pages; an info line explaining what's under the pointer; keyboard first | Dense dark panels, tiny controls |
| Linear | Feedback on the next frame, sharp focus, key hints in place, Undo instead of confirmation dialogs | Dark gradients and glow |
| Instrumentation | Graticule, large mono readouts, one on/off status lamp | Bezels, phosphor glow |
| Editorial systems | Pattern name set like a headline, with its facts in a title block and captions in mono | Pull quotes, decorative rules |

## Layout

```
Masthead 56   glyph SIGNAL STUDIO · tagline ............ [lamp] OUTPUT · IDLE · 00001 LAB–001 · Help
Body          LIBRARY 264 | SHAPE (fluid) | EXPORT 336 (surface-2)
Info line 32  what's under the pointer ............................................. its keys · ? all keys
```

- **01 · Library (left rail).** A single list of the 12 presets in 4 groups. Every row has a true-length glyph on one shared scale. Save and the saved list live here.
- **02 · Shape (centre).** From top to bottom:
  - A title block: name, description, length and steps. Above it, only once you edit, "Edited from Double tap. Revert".
  - The scope: at least 256 px tall, with a 0–100 axis, 50 ms graticule and an end marker. The selected step has a dimension line.
  - The transport: Play, output, Undo and Redo, and a readout.
  - The step readout: strength, duration, + Pulse, + Pause, and a ··· menu holding Duplicate, Earlier, Later and Delete.
  - A "Whole pattern" disclosure showing a one-line summary of intensity, speed, snap and motors.
- **03 · Export (right rail).** Target toggle, then Copy Java (ink primary), file name and Download, two numbered steps with code, "Show the file", and pattern file actions.
- **Phone.** Library becomes a button that opens a sheet. The title block, scope, output, step and whole-pattern sections stack in that order. The dock holds Play and Copy Java, and Play appears only in the dock.

## Rules

- **One orange.** At rest there's nothing orange. While playing, the active step, the playhead and the lamp are signal. Copy Java is ink. Errors and the keyboard focus ring use `signal-text` (5.07:1 on paper), because signal orange itself is 2.87:1, under the 3:1 a focus indicator needs.
- **Type.** Manrope 400/600/800 and JetBrains Mono 400/500, self-hosted. Sizes are 11 (legend), 13 (data), 14 (small), 17 (body), 24, 28/32 (readouts), 40 (pattern name). Legends are uppercase mono at +6% tracking, never below 11 px.
- **Colour.** Paper theme tokens. `ink-muted` is used only on `surface`; on `surface-2` (the export rail and selected step) secondary text is `ink-2`, because muted text there falls under 4.5:1.
- **Space.** Use the 4 px steps up to 32, then 48/64/96. Hairlines are 1 px; `radius-0` everywhere.
- **Controls.** Buttons are square, mono and uppercase, 44 px tall. Primary is an ink fill and secondary is an outline. Drag handles are 12 px squares with at least a 24 px hit area (44 px on touch).
- **Motion.** 120 ms for press and hover, 240 ms for disclosures, 480 ms for the first-load glyph count. The playhead moves linearly in real time. Respect reduced motion.
- **Info line.** It replaces the always-visible keyboard paragraph and most notes. Each control has a one-line description and its keys.
- **Voice.** Plain and specific, honest about what has and hasn't been tested. See the design system's voice table.

## Open questions

1. ~~Merge the FTC vocabulary into the library display.~~ **Resolved:** it is a folded group at the foot of the library (`components/Library.tsx`, the `reference` group from `domain/vocabulary.ts`). `vocabulary.ts` itself is unchanged.
2. ~~Self-host the fonts or load them from Google Fonts.~~ **Resolved:** self-hosted, in `studio/src/fonts` with their OFL licences, declared at the top of `styles.css`. No request goes to Google.
3. Add an Ink (dark) theme for pit use after alpha. **Still open.**
4. ~~Restyle Lab in the same shell now, or after alpha.~~ **Resolved:** restyled now. Lab uses the shared masthead, `Wordmark` and an Experimental `Tag` (`lab/LabApp.tsx`, `lab/lab.css`); see [SIGNAL Lab](../research/lab.md).
