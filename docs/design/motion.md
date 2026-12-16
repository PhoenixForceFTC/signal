# Motion direction for the public pages

**Direction:** Felt motion. **Applies to:** the homepage and Start (`studio/src/site/`). Studio keeps its own, quieter motion rules in [direction.md](direction.md).

SIGNAL is about a feeling you can't see, so the site's motion makes it visible: almost everything that moves on the page is a real haptic pattern being played. The controller shakes with a pattern's strength and rhythm, the scope's playhead runs at the pattern's true speed, and the closing section plays *Endgame*. Generic landing-page motion (sections fading up on scroll, staggered lists, page-transition curtains) was tried and removed in December 2026, because it made the site look like a template and slowed every click.

## What the research says

Awwwards' Site of the Year winners for 2025 (*Lando Norris* by OFF+BRAND, *Messenger* by abeto) and 2024 (*Igloo Inc* by abeto and Bureaux) all carry the 3D tag, and the two 2025 winners also carry WebGL. Lando Norris adds GSAP and gesture interaction, Messenger adds Three.js and storytelling, and Igloo is tagged for animation, transitions and infinite scroll. On their Developer Award scorecards, *Animations/Transitions* is the highest or near-highest score (8.6, 9.0, 9.6). *Accessibility* is among the lowest (7.0, 7.6, 6.6), and *Usability* is the lowest design-side score on all three (7.9, 7.46, 7.5). The jury weighs Design 40 %, Usability 30 %, Creativity 20 % and Content 10 %. Sources: the [Sites of the Year list](https://www.awwwards.com/websites/sites_of_the_year/) and the site pages for [Lando Norris](https://www.awwwards.com/sites/lando-norris), [Messenger](https://www.awwwards.com/sites/messenger) and [Igloo Inc](https://www.awwwards.com/sites/igloo-inc).

We took one 3D object as the hero and transitions between states from those sites, and left out what costs them usability and accessibility. WCAG sets the floor:

- **2.2.2 Pause, Stop, Hide (A).** Anything that moves on its own for more than five seconds alongside other content needs a way to pause it ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide)).
- **2.3.3 Animation from Interactions (AAA).** Motion triggered by scrolling, parallax included, can set off vestibular disorders, so provide a way to turn non-essential motion off ([W3C](https://w3.org/WAI/WCAG21/Understanding/animation-from-interactions)).
- **2.3.1 Three Flashes.** No more than three flashes in any second. Signal orange (`#ff4f00`) counts as a *saturated red* under WCAG's definition (R / (R+G+B) ≥ 0.8), so the stricter red-flash rule applies to it.

## Nine rules

| # | Rule | On screen |
| --- | --- | --- |
| 1 | **Everything that moves plays a pattern.** | The glyph in Start's opening plays like a pattern. The hero controller and scope play *Object acquired*, hovering a preset plays it, and the closing plays *Endgame*. Timings are the patterns' real milliseconds. |
| 2 | **Ink moves, orange happens.** | Orange appears only while something plays. It leaves a trail behind the playhead that fades out, and it never blinks. A grip's orange follows its motor through a meter-like envelope (30 ms rise, 180 ms fall), so a 60 ms stutter flickers but can't strobe. A test checks every preset stays at or under three flashes a second (`site/motion.test.ts`). |
| 3 | **One performer per screen.** | Only the thing in view plays: the hero, or the active step of *How it works*, or a preset being hovered. Everything stops when it scrolls out of view or the tab is hidden. |
| 4 | **Arrive, perform, rest.** | The hero plays three times, then rests, with one Play/Stop button under it. Diagrams play when their step arrives, then hold their final frame. Nothing loops forever. |
| 5 | **Native scroll.** | No scroll-jacking and no smooth-scroll library. *How it works* uses a sticky stage on top of normal scrolling. Scroll-linked movement is capped at a few degrees of turn and 40 px. |
| 6 | **Reading stays still.** | Text is there when the page loads. Only the hero headline rises, once, word by word. Sections don't fade up on scroll, lists don't stagger in, and code isn't typed out except in the *Export* diagram, where typing is the step being shown. Nothing follows the cursor. There is no marquee and no autoplaying carousel. |
| 7 | **One family of curves.** | The few arrivals use expo-out (`cubic-bezier(0.16, 1, 0.3, 1)`) at about 600 ms. Fades and controls keep Studio's 120 / 240 / 480 ms and `--ease`. The camera crane-moves around the controller: expo-out when it comes down from above, ease-in-out between Start's angles. It only cuts when motion is off. |
| 8 | **Links go at once.** | A click on a link navigates straight away. There is no curtain or "Opening Studio" screen in between. |
| 9 | **Off means off.** | **Motion** in the masthead turns it all off, and the setting is remembered. It starts off when the system asks for reduced motion. With motion off, every page is complete and still: no opening sequence, no shake, no ripples, no parallax. A pattern still shows its playhead when someone presses Play, because that is content. |

## Fatigue: what was considered

| Risk | Answer |
| --- | --- |
| A hero that never stops | It plays three times and rests. Only its Play button runs it again, and Stop ends it at any point. |
| Many things moving at once | Only one performer in view, the rest wait for scroll or hover |
| Flashing | Orange fades instead of blinking, and grip colour is rate-limited and tested against WCAG 2.3.1 |
| Vestibular triggers | Parallax at most 40 px, the controller turns at most about 12°, there is no zoom on scroll, and all of it is off with Motion off |
| Sitting through an opening sequence every visit | Start's opening runs once per browser session, can be skipped with any key, click, tap or scroll, and lasts about 2 s |
| Heavy black masses | Scope bars are 96–240 px tall, and big ink areas sit beside paper and white space |
| Long lines and dense text | Text keeps a 34–46 em measure, and sections are separated by rules and space rather than boxes |
| Fans and battery | The 3D scene only draws while something changes (a pattern playing, the camera moving, the pointer tilting). It stops when the stage is off screen, and it falls back to 2D if it runs slowly. |

## Choreography

**Start's opening (about 2 s, once per session):**

1. 0–700 ms: the SIGNAL glyph's five modules rise one after another, and a hairline draws across the screen.
2. 700–1350 ms: an orange playhead sweeps the glyph, each module swells as it is played, and the orange fades out behind it.
3. 1350–2100 ms: the paper lifts, the glyph flies into the masthead, and the 3D controller crane-moves from a plan view to a three-quarter view. The question arrives word by word, and the moments follow 45 ms apart.

**Homepage arrival:** the headline rises word by word, "Feel" gives one double tap, the scope's bars grow from the baseline, and *Object acquired* plays. Everything else on the page is already in place.

**Moving between Start's steps:** the question fades out in 120 ms, the next one fades in over 240 ms, and the camera crane-moves to a new angle for each step: three-quarter, side, then front.

## 3D

The stage reuses Studio's model (`spatial/assets/controller.glb`, from "PS5 Controller" by Taohid Animation, CC BY 4.0, credited under the stage). It is drawn in paper and ink, on a graticule floor like the scope's. Pins mark motor 1 and motor 2 at the grips and show each motor's live strength. Three.js loads only after the page has drawn, when the browser is idle: about 255 KB of script (gzipped) and the 430 KB model, the same files Studio's 3D view uses. The 2D drawing shows first and stays if WebGL is missing, Save-Data is on, or the scene runs slowly. The floor fades out at the stage's edges, and a pin near the bottom edge moves its label above the grip so it stays on the stage.
