# SIGNAL design system across surfaces (Stage 7)

[Creative direction](direction.md) sets the rules. This page says how they carry across every SIGNAL surface, and which pieces are shared so that they stay the same. The full token and component reference is the 10100 Labs design system artifact.

## Hierarchy of surfaces

Studio is the product. Everything else either brings people to Studio, helps them use what they made, or, for a few, studies whether it works.

| Surface | Role | Reached from | Primary? |
| --- | --- | --- | --- |
| Landing page (Phase 006) | Says what SIGNAL is, opens Studio | the web | Public front door |
| **Studio** | Make, feel and export a pattern | landing page, README | **The centre** |
| Pattern library | Choose a starting point | Studio's 01 Choose rail | Inside Studio |
| Export | Get the pattern onto the robot | Studio's 04 Export rail | Inside Studio |
| Settings | Advanced: motors, snap; output choice | Studio, under Whole pattern | Inside Studio |
| SIGNAL Learn | Optional first pattern | Studio's first-visit line; Help | Inside Studio |
| Hardware support | What works and how far it is checked | Studio: Help; docs | Secondary |
| Documentation | Depth: preview, Core, architecture | README, landing footer, Help | Secondary |
| SIGNAL Lab | Research with participants | Studio: Help → Research only | **Never primary**; tagged Experimental |

Internal research tools are never in primary navigation because they exist. They are one level down, labelled, and the public story never depends on them.

## Shared pieces

| Piece | Where | Used by |
| --- | --- | --- |
| `Wordmark` | `components/Brand.tsx` | Studio, Lab, landing |
| `Tag` (Experimental, Beta) | `components/Brand.tsx` | Lab masthead, Help menu |
| `EvidenceTag` | `components/Brand.tsx` | Export rail, Hardware support, landing |
| `SignalGlyph`, `BitTag` | `components/Glyphs.tsx` | Studio masthead (live meter), Lab, landing |
| Masthead (56 px, glyph, product, tagline, right slot) | `.masthead` in `styles.css` | Studio, Lab, landing |
| Numbered legends (`01 Choose`) | `.legend`, `.legend-number` | Studio areas, Lab chapters, landing sections |
| Ruled tables, mono uppercase heads, tabular figures | `.lab-table`, `.support-table` | Lab, Hardware support, docs |
| Dialog shell | `.keys-dialog` | Keyboard shortcuts, Hardware support |
| Hatched mark | evidence and provenance squares | Evidence tags, Lab's synthetic data, timeline pauses |

## One visual language for "how sure are we"

A small square says how far something has been checked, everywhere: Studio, Lab, docs and, later, the landing page.

| Square | Studio and docs: evidence | Lab: data source |
| --- | --- | --- |
| □ empty | Not tested | – |
| ▨ hatched | Simulated or software-tested | Synthetic |
| ■ solid | Physically verified | Measured |

Hatching always means "not real-world yet". Solid means a real person or real hardware was involved. Colour never carries it alone.

## Documentation conventions

Markdown on GitHub cannot take Studio's styles, so documents follow the system in structure and voice instead:

- **Title, then one sentence** saying what the page is for.
- **Numbered or ordered sections** that match the product: Make → Feel → Put on the robot ([index](../README.md)).
- **Tables for anything compared**, with the same column order: what it is, where it works, what it loses, how far it is checked.
- **Evidence marks** (□ ▨ ■) and bold "not tested" statements, never softer wording than the truth.
- **Studio's words** for Studio's parts: Choose, Customize, Experience, Export; pulse, pause, step, strength, duration.
- Code paths in backticks; links to other docs by their title.

## Checks for any new surface

1. Does it send people toward Studio, or help them finish what they made there?
2. Is orange used only for something live?
3. Does every claim about hardware carry its evidence mark?
4. Is anything internal (Lab, test pages) kept out of primary navigation?
5. Does it work at 390 px, with the keyboard, and with reduced motion?

## What SIGNAL does not do (Stage 9 audit, December 2026)

Checked across Studio, SIGNAL Learn, Lab, the Hardware support window and the landing direction, by searching the styles for each pattern and by measuring every visible element in the browser (no element has a corner radius, a drop shadow, a blur or a filter).

| Generic pattern | In SIGNAL | Where it was, and what changed |
| --- | --- | --- |
| Cards everywhere | Rules and ruled tables divide content. Boxes only frame one thing to act on: the Learn card, an opened Lab session, dialogs | – |
| Large rounded containers, pills | `radius-0` everywhere | The only circles are drawings: the Learn fingertip and the controller in the spatial view |
| Decorative gradients | None. The two linear gradients draw the timeline's grid lines; the hatching marks pauses and "not real-world yet" | – |
| Purple, blue or glowing accents | Paper, ink and one orange that means live | A stray grey hex for the Intensity trim is now the `--trim` token |
| Glassmorphism, drop shadows | None | The Learn card's soft drop shadow was removed: its 3 px ink top edge already separates it |
| Dashboard statistics | Two readouts: Length and Steps | The **Source** readout was dropped: the library already highlights it and it was hidden below 1240 px anyway. Where a pattern came from now shows only when it matters, in the edit line: "Edited from Double tap. Revert" |
| Giant sidebars | The library rail is 264 px of real content, and folds into a bar below 1240 px | – |
| Emoji as icons | None. ✓ and × are text glyphs; the pulse and pause icons are drawn | – |
| Marketing illustrations | None. The pictures are data: true-length glyphs, the timeline, the simulated controller | – |
| Oversized headings in the editor | The pattern name dropped from 40 to 32 px; numbers stay at 28 px as readouts | Lab and the landing page keep larger heads; they are pages to read, not tools |
| Explanatory copy | One line where a reader needs it | Shorter: "The preset itself is unchanged" moved into the Revert hint; the saved-patterns note and the export evidence line were cut down; the Hardware support menu entry lost its "What works" label |

Kept on purpose, so this does not tip into a bare minimalism that hides what things do: the numbered legends (they are the four actions), the info line, the hints, the evidence squares, the timing and consent notes in Lab, and every visible label on a button.
