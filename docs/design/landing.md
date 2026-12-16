# Landing page direction (prepared for Phase 006)

**Built (December 2026):** the homepage is `studio/index.html` (`src/site/HomePage.tsx`) and Studio moved to `studio/studio/`. A first-visit set-up, **Start** (`studio/start/`, `src/site/StartPage.tsx`), was added; see "As built" at the end. This is the direction it was built from. The mockups (desktop, phone, shared components) are on the design canvas "SIGNAL landing page direction" (https://claude.ai/artifact/NLDqKzncF1JWGvttErPHwK, private to the team until shared).

## Job

Say what SIGNAL is in one screen and get an FTC student into Studio. Studio is the product; the page is its front door.

## Structure

| # | Section | Content | Notes |
| --- | --- | --- | --- |
| – | Masthead | Glyph, **SIGNAL**, "by 10100 Labs"; How it works · Patterns · Hardware · Docs · GitHub; **Open Studio →** | Open Studio is the only filled button on the page. No Lab |
| 1 | Hero | "Feel what your robot knows." One sentence on what Studio does. **Open Studio**, *Learn it in 90 s* (links to Studio with `#learn`, which opens SIGNAL Learn) | Right: Object acquired on the real timeline, playing. The playhead and playing step are the page's only orange |
| 2 | Four actions, one screen | 01 Choose, 02 Customize, 03 Experience, 04 Export, one sentence each | Studio's own words and numbers |
| 3 | One line in your OpMode | The exported call in context, and a spec table (file, needs, length, motors) | Shows the end result before anyone opens Studio |
| 4 | Twelve patterns | Every preset with its true-length glyph on one scale | The library, as in Studio's 01 Choose |
| 5 | How far it has been checked | "Nothing has been felt on a robot yet." The evidence table from [hardware.md](../hardware.md) | Honest about size, as the 10100 Labs voice asks |
| 6 | Closing | "Make your first pattern." **Open Studio →** | |
| – | Footer | 10100 Labs logo, one line on who built it, links: Studio, Docs, Hardware support, Research notes, MIT licence | Research appears only here, as notes, never as Lab |

## Rules

1. Every path leads to Studio. Nothing on the page needs an account or install.
2. SIGNAL Lab and other internal tools never appear in navigation. Research is a footer link to the notes.
3. One live thing, in orange: the playing pattern. Buttons are ink.
4. Every hardware claim carries its evidence square (□ ▨ ■). When a row of `support.ts` changes, the page changes.
5. No invented numbers, logos, testimonials or "teams worldwide". No photos until there are real ones, captioned in mono.
6. Phone first in checking: the hero, Open Studio and the evidence list must all work at 390 px.

## Built from

| Piece | Source |
| --- | --- |
| Wordmark, Tag, EvidenceTag | `studio/src/components/Brand.tsx` |
| Glyph, bit tags | `studio/src/components/Glyphs.tsx` |
| Buttons, labels, spec table, status chips, logo | the 10100 Labs design system components (`Labs10100.*`) |
| Tokens and type | `studio/src/styles.css` (Paper theme), Manrope and JetBrains Mono, self-hosted |
| Evidence rows | `studio/src/preview/support.ts` |
| Spatial or timeline hero | `spatial/useLoopingPlayback.ts` exists for exactly this, with `Controller2D` as the light version |

Open questions for Phase 006: where the page is hosted (GitHub Pages next to Studio is simplest), and whether to show the 3D controller (943 KB) or the 2D one on the page.

## As built

What differs from the structure above, and why:

- **Start, a three-question set-up.** *Start a pattern →* leads to `start/`: 01 the FTC moment ("The intake grabs a game piece"), which plays its preset as it is picked; 02 how the team writes code (plain FTC SDK or SIGNAL Core), with the OpMode lines it will need; 03 a summary, then **Open Studio with *pattern* →**, which opens Studio with that preset and export target (`domain/handoff.ts`). Every screen has *Skip to Studio*, nothing is stored, and the guided tour (SIGNAL Learn) is offered at the end for anyone new.
- **One filled button.** The hero and closing use *Start a pattern →* as the filled button, since it leads into Studio with a pattern ready. *Open Studio* is the outlined route for people who know the way, in the masthead and the closing.
- **The hero figure** is drawn from the real preset (`PatternScope` in `src/site/Site.tsx`) and shows Studio's 3D controller (`src/site/stage/`), which loads after the page with the 2D controller shown first. It plays *Object acquired* three times, then rests with a Play/Stop button. This answers the 3D-or-2D question above.
- **Motion** follows [motion.md](motion.md): a one-time opening on Start, word-by-word headlines, a sticky *How it works* whose four diagrams play as each step arrives, presets that play when hovered, and an *Endgame* closing. **Motion** in the masthead turns all of it off and is remembered; it starts off under reduced motion. Grip colour is tested against WCAG's three-flash limit (`src/site/motion.test.ts`).
- **The model credit** ("PS5 Controller" by Taohid Animation, CC BY 4.0) is in the footer of both pages, as the licence requires.
- **The patterns and the evidence table** come from `PRESET_GROUPS` and `preview/support.ts`, so they change when those do. Each pattern links into Studio with that preset open.
- **Studio's wordmark** now links back to the homepage.

Checked in Chromium at 1440 and 390 px with scripted clicks: every link, the Start flow end to end, and the handoff into Studio (pattern, export target, address cleaned). The motion pass was checked the same way at 1440, 700 and 390 px: Start's opening and its hand-off to the page, the camera angles per step, the leave curtain, all four *How it works* diagrams, the hero's three plays and rest, and Motion off (everything visible and still, except the 2D drawing fading to 3D). Not checked: real phones, Safari and Firefox, a slow GPU (the 2D fallback was not triggered), screen readers, or any first-time visitor using it.
