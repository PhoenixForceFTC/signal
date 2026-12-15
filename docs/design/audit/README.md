# SIGNAL Studio: design audit (Phase 005.5, Stage 1)

**Scope.** SIGNAL Studio (`index.html`) and SIGNAL Lab (`lab.html`), built from the 13 Dec `dist/`, rendered in Chromium at 1440, 1920, 1024 and 390 px wide. States checked: first load, playing, separate motors, SIGNAL Core export, new pattern. Screenshots are in this folder. Nothing was changed in the app.

**Not checked.** Real touch input, screen readers, a physical controller, and use by an actual first-time user. The findings below come from inspecting the rendered pages and the source. None of them have been tested with people.

## Verdict

Studio is honest, accessible and functionally careful. The interaction model in `docs/interaction-design.md` is better than most tools at this stage, and it should be kept. The problem is the visual identity, not the behaviour. On screen it reads as a well-made form: three equal columns, each opening with the same 28 px title and 4 px rule, with 49 controls of roughly equal weight. The thing that makes SIGNAL an instrument, the pattern you are about to feel, takes up about 15% of the first screen. It also doesn't yet look like a 10100 Labs product. It uses Helvetica on pure white with its own 8 px grid and its own orange. The team's design system specifies Manrope and JetBrains Mono, warm paper, a 4/16 px module and a different signal orange (`#ff4f00`), and it already defines a SIGNAL glyph.

## Most important problems

Ranked by how much each one hurts the "feel it in 30 seconds" goal and the alpha's first impression.

### 1. The instrument is the smallest thing on the screen
- The timeline lane is 136 px tall (84 px per lane with separate motors). The pattern name above it is set larger (40 px) than anything in the plot.
- The time axis runs to about 1.8× the pattern length, so a 250 ms pattern fills only half of the plot width and the rest is empty grid.
- The strength axis has no scale. You can read 0 / 50 / 100 % only from the number on the selected bar.
- With separate motors, a 0% step shows as nothing at all on a grey selection fill (`state-separate-core.png`). It's hard to tell "off" from "not drawn".

### 2. Orange no longer means "live"
The design system's rule is one signal per view, used only for live state. In Studio, orange is the Copy Java slab (the loudest object on first load, before the user has done anything), the focus ring, error text and the playhead, all at once. During playback the 2 px orange playhead is quieter than the export button (`state-playing.png`), so the one moment when the product is actually doing something is the least visible.

### 3. Stage scaffolding takes more space than its content
"01 Choose / 02 Shape / 03 Export" is a good idea, but as built each stage spends about 100 px on a title, hint and heavy rule before any content starts. Three identical headers give the three columns equal visual weight, when Shape is the work and the other two are supporting rails. Below 760 px the user scrolls through about 770 px of presets before reaching the editor (`studio-phone-full.png`).

### 4. Too many controls at the same weight
Shape alone has Play, an output select, 4 evidence facts, Undo, Redo, Snap, a two-button motor toggle, an always-visible keyboard cheat sheet, 2 number fields, 7 step buttons and 2 sliders. They're all 1 px outlined boxes at 13 px, so nothing tells the eye which ones are primary. Progressive disclosure is stated in AGENTS.md but isn't visible on screen.
- Undo and Redo sit at the far right, away from the timeline they affect.
- Earlier, Later and Duplicate repeat what drag and keys already do, and get the same weight as Add pulse.
- The preview "evidence" (API / Hardware / Playback / Felt) is valuable but is shown all the time, even on Screen only.
- Intensity and Speed are below the fold at 900 px, even though they're among the most expressive controls.

### 5. The library repeats itself and hides the differences
- 18 entries in 5 groups. The FTC vocabulary group largely restates the preset groups: Object acquired / Acquired, Shooter ready / Ready to shoot, Mechanism jammed / Intake jammed / Mechanism fault.
- Sparklines are scaled to a fixed width, so length is lost. Released, Shot fired and Intake jammed all draw as the same solid block. But how many and how long is exactly what drivers can feel.
- Saving happens in Export ("Save in browser") but the saved list is in Choose, and its empty state sends you to "step 03". One task is split across two columns.

### 6. Typography and brand drift
- The type stack is Helvetica Neue / system mono. The system specifies Manrope (400/600/800) plus JetBrains Mono (400/500), with its rule: "if it has a unit, it's mono".
- Sizes in use: 11, 11.5, 12, 13, 14, 15, 17, 20, 28 and 40 px, with no scale behind them. The system's scale is 11 / 13 / 14 / 17 / 24 / 40 / 64.
- The masthead is plain text: "SIGNAL Studio · Feel what your robot knows · LAB–001 · 10100 Labs". There's no mark, and the SIGNAL glyph (the 1·2·3·2·1 intensity envelope, which is itself a haptic pattern) isn't used anywhere.
- Colour: pure `#fff` instead of `surface #f2efe8`; `#d13a00` instead of `signal #ff4f00` / `signal-text #b83800`; an 8 px unit instead of the 4 / 16 / 20 px module.

### 7. Lab looks like a different product
Lab uses a centred 1100 px column, native blue checkboxes, a full-width grey "Start session" bar, its own heading sizes and its own warning style (`lab-desktop-full.png`). It shares Studio's stylesheet but not its structure. The system already has what Lab needs: `EXP-###` numbering, `StatusChip`, `SpecTable` and the experiment stamp.

### 8. Smaller defects found during the audit
- **New pattern + SIGNAL Core** exports `UntitledPatternPattern.java` (`state-new.png`): the class suffix doubles up.
- The pattern name is an input that looks like a heading. Nothing shows it can be edited until you hover, and New pattern doesn't focus it.
- On the phone, the dock repeats Play and Copy Java while the in-page Play is still visible. That's fine, but on load both are on screen at once.
- 8 of 49 controls are under 32 px tall. The timeline's duration handle is 14 px wide, and the selected-step strength handle is a 14 × 8 px box. Both are hard to hit on touch.
- Copy, download, import and save are four peer buttons, so the JSON section looks as important as Java export.

## What's working (keep it)
- The timeline draws exactly what the SDK plays: square steps, no smoothing, hatched pauses, grey for the part Intensity cuts off. This honesty is the brand.
- Undo instead of confirmation dialogs; Revert; "the preset itself is unchanged".
- Full keyboard model, a single listbox for steps, typed alternatives to every drag.
- The preview's honest separation of *accepted* and *felt*, with "Did you feel it?".
- The square, hairline, monochrome base is already close to the system. This is a refinement, not a reversal.

## Proposed direction: "The instrument face"

**Idea.** Studio is one object, a pattern on a measured scope, with a library rail on the left and an output rail on the right. The pattern is drawn like an engineering drawing from the 10100 Labs system: dimension lines, a title block, mono annotations. Orange appears only when the pattern is actually playing. *Form follows feedback* becomes literal: the screen gets louder only when the controller does.

### Layout (desktop)
```
┌ glyph SIGNAL ·00001·  Feel what your robot knows. ─────────────── Lab ┐
│ LIBRARY      │ TITLE BLOCK  Double tap · 250 ms · 3 steps · preset   │ EXPORT    │
│ (rail, 240)  │──────────────────────────────────────────────────────│ (rail,    │
│ one list,    │  100 ┤ ███        ███                                 │  320)     │
│ 12 patterns, │   50 ┤ ███        ███          SCOPE (≥ 300 px)       │ [Copy     │
│ true-length  │    0 ┼─███────────███──┬──────                        │  Java]    │
│ glyphs,      │      0   80  170  250 ms   ← dimension line on sel.   │ ink, not  │
│ + saved      │──────────────────────────────────────────────────────│ orange    │
│              │ ▶ PLAY  OUT·SCREEN  ↶ ↷ │ STEP 1  100 %  80 ms  + − │           │
│              │ ▸ Whole pattern: intensity · speed · snap · motors     │           │
└──────────────┴──────────────────────────────────────────────────────┴───────────┘
```

### Principles for Stage 2
1. **Scope first.** The plot is at least 300 px tall, with a labelled strength axis (0 / 50 / 100) and an x-axis fitted to the pattern plus one snap step of headroom. The selected step gets a dimension line and a mono readout, as in the system's drawing language. The step inspector sits directly under the plot as a single readout row, not a separate form.
2. **One orange.** At rest, `signal` appears nowhere except the focus ring. While playing, it fills the active step and the playhead. Copy Java becomes the ink-filled primary button. Errors use `signal-text`.
3. **Rails, not stages.** Keep the 01 / 02 / 03 order, but as small uppercase mono labels at the top of each column instead of 28 px headings. Remove the 4 px rules.
4. **Show less by default.** Visible: Play, output, Undo / Redo, the selected step's values, Add pulse / pause. Behind a "Whole pattern" disclosure: Intensity, Speed, Snap, Linked / Separate. On demand: the evidence facts (one status line, expandable) and the keyboard help (a `?` overlay). Earlier, Later and Duplicate move into that overlay and a small step menu.
5. **One library.** Merge the presets and FTC vocabulary into one list of distinct patterns (for the team to decide; the vocabulary is shared with Core and Lab). Draw the glyphs at true relative length so rhythm and duration stay readable. Move Save next to the saved list.
6. **Use the system as-is.** Manrope + JetBrains Mono, Paper tokens, a 4 / 16 / 20 px spacing scale, `radius-0`, motion at 120 / 240 / 480 ms only for playback and real state changes. The SIGNAL glyph goes in the masthead, and LAB–001 becomes a `BitTag` (`00001`).
7. **Phone.** Title block → scope → transport → step readout come first. The library becomes a horizontal strip or a sheet opened from the title block. Keep the dock. Make touch targets at least 44 px, including the duration handle hit area.
8. **Lab joins the shell.** Same masthead and rails. Sessions are numbered `EXP-###` with a status chip, and set-up is laid out as a spec table. The running-trial screen stays deliberately blank.

### Decisions for the team before Stage 2
- **Fonts:** load from Google Fonts (a network dependency at runtime) or self-host the woff2 files in `studio/public` (no new npm dependency). I recommend self-hosting.
- **Merging the library:** this touches `vocabulary.ts`, which Core and Lab also use. The display could be merged without changing the data.
- **Ink theme:** a dark theme may suit pit and practice use. It's worth asking drivers before building it.
- **Lab in scope for alpha:** it's internal, so it could follow Studio in a later pass.
