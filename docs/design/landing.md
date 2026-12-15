# Landing page direction (prepared for Phase 006)

There is no public landing page yet. This is its direction, so Phase 006 can build it from parts that already exist. The mockups (desktop, phone, shared components) are on the design canvas "SIGNAL landing page direction" (https://claude.ai/artifact/NLDqKzncF1JWGvttErPHwK, private to the team until shared).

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
