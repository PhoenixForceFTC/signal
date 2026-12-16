import { useEffect, useRef, useState, type CSSProperties } from "react";
import { EvidenceTag } from "../components/Brand";
import { patternSlug, studioHref } from "../domain/handoff";
import { javaClassName } from "../domain/java";
import { totalDurationMs } from "../domain/pattern";
import { PRESET_GROUPS, PRESETS } from "../domain/presets";
import { LEARN_PATTERN } from "../learn/lessons";
import { PREVIEW_SUPPORT, ROBOT_SUPPORT } from "../preview/support";
import { channelState } from "../spatial/channels";
import { HowItWorks } from "./HowItWorks";
import { clamp01 } from "./motion";
import { GlyphPlayer, LeaveCurtain, MotionToggle, PatternScope, REPO, SiteFooter, SiteMasthead, useLeave, Words } from "./Site";
import { StageView } from "./stage/StageView";
import { useInView, useMotion, usePageVisible, usePatternLoop, useRevealAll } from "./useMotion";

const STUDIO = "./studio/";
const START = "./start/";

/** Every preset shares one scale, so a short tap looks short next to a long buzz. */
const LONGEST_MS = Math.max(...PRESETS.map(totalDurationMs));
const GLYPH_PX = 120;
const ENDGAME = PRESETS.find((pattern) => pattern.name === "Endgame") ?? LEARN_PATTERN;

const nth = (index: number) => ({ "--i": index }) as CSSProperties;

/**
 * The homepage. Its motion is the product's: the hero plays Object acquired on a 3D controller
 * three times and rests, How it works acts out each of Studio's actions as it scrolls by, and
 * the page ends on Endgame. Everything follows the Motion setting. See docs/design/motion.md.
 */
export function HomePage() {
  const hero = LEARN_PATTERN;
  const heroMs = totalDurationMs(hero);
  const heroClass = javaClassName(hero.name);
  const motion = useMotion();
  const visible = usePageVisible();
  const leave = useLeave(motion);
  const main = useRef<HTMLElement>(null);
  const heroSection = useRef<HTMLElement>(null);
  const heroInView = useInView(heroSection, { threshold: 0.2 });
  const [settled, setSettled] = useState(false);
  const turn = useRef(0);
  const wake = useRef<(() => void) | null>(null);
  useRevealAll(main);

  // The first play waits for the headline and the controller to arrive.
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(true), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  // Arrive, perform, rest: three plays, then still until Play is pressed.
  const loop = usePatternLoop(heroMs, { autoplay: motion && settled, allowed: heroInView && visible, plays: 3, gapMs: 1600 });

  // Scrolling away turns the controller a few degrees, as if the camera stayed while you left.
  useEffect(() => {
    const section = heroSection.current;
    if (!section) return;
    const update = () => {
      const box = section.getBoundingClientRect();
      turn.current = motion ? -0.32 * clamp01(-box.top / Math.max(box.height, 1)) : 0;
      wake.current?.();
    };
    update();
    if (!motion) return;
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [motion]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteMasthead home="./" progress>
        <nav aria-label="Main" className="site-nav">
          <a href="#how">How it works</a>
          <a href="#patterns">Patterns</a>
          <a href="#checked">Hardware</a>
          <a className="site-nav-wide" href={`${REPO}/tree/main/docs`}>
            Docs
          </a>
          <a className="site-nav-wide" href={REPO}>
            GitHub
          </a>
        </nav>
        <MotionToggle />
        <a className="button" href={STUDIO} onClick={leave.follow("Studio")}>
          Open Studio
        </a>
      </SiteMasthead>

      <main id="main" className="site-main" ref={main}>
        <section className="hero" ref={heroSection} aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="legend hero-arrive" style={nth(0)}>
              LAB–001 · Open source · For FTC teams
            </p>
            <h1 id="hero-title">
              <Words text="Feel what your robot knows." accent="Feel" />
            </h1>
            <p className="lede hero-arrive" style={nth(4)}>
              Design controller rumble in your browser, feel it, then paste one Java file into TeamCode. Your driver keeps their
              eyes on the field. No account, no install.
            </p>
            <div className="hero-actions hero-arrive" style={nth(5)}>
              <a className="button primary" href={START} onClick={leave.follow("Start")}>
                Start a pattern →
              </a>
              <a className="button" href={studioHref(STUDIO, { learn: true })} onClick={leave.follow("the guided tour")}>
                Learn it in <span className="duration">90 s</span>
              </a>
            </div>
            <p className="hero-note hero-arrive" style={nth(6)}>
              Three questions, then Studio opens with your pattern ready to play.
            </p>
          </div>

          <div className="hero-figure">
            <div className="hero-figure-head legend hero-arrive" style={nth(2)}>
              <span>
                <span className="legend-number">03</span> Experience · {hero.name}
              </span>
              <span>
                {heroMs} ms · {hero.steps.length} steps
              </span>
            </div>
            <div className="hero-stage">
              <StageView
                state={channelState(hero, loop.elapsedMs, hero.steps.length - 1)}
                motion={motion}
                angle="hero"
                turnRef={turn}
                wakeRef={wake}
                label={`A controller, simulated, playing ${hero.name}: both grips swell from light to full strength over ${heroMs} milliseconds.`}
              />
            </div>
            <PatternScope
              pattern={hero}
              elapsedMs={loop.elapsedMs}
              label={`${hero.name}: three steps over ${heroMs} milliseconds, rising from light to full strength.`}
            />
            <div className="hero-figure-foot hero-arrive" style={nth(7)}>
              <button
                type="button"
                className="play"
                data-playing={loop.running || undefined}
                onClick={() => (loop.running ? loop.stop() : loop.run(motion ? 3 : 1))}
              >
                {loop.running ? "■ Stop" : "▶ Play"}
              </button>
              <p>
                The intake grabs a game piece; the grip swells and ends firm.
                <span className="legend"> Simulated in the browser</span>
              </p>
            </div>
          </div>
        </section>

        <HowItWorks motion={motion} />

        <section className="site-section split opmode-section" aria-labelledby="opmode-title">
          <div className="section-head" data-reveal="">
            <p className="legend">
              <span className="legend-number">04</span> Export
            </p>
            <h2 id="opmode-title">One line in your OpMode</h2>
            <p>
              Studio writes a standalone class for the FTC SDK. Save it in TeamCode, and call it once when something happens. Teams
              that want priorities and cooldowns can use SIGNAL Core instead.
            </p>
          </div>
          <div className="opmode" data-reveal="" style={nth(1)}>
            <pre>
              <code>
                <span className="code-line code-muted" style={nth(0)}>
                  {"// when the intake closes on a game piece"}
                </span>
                <span className="code-line" style={nth(1)}>
                  {"if (intake.hasGamePiece() && !hadOne) {"}
                </span>
                <span className="code-line" style={nth(2)}>
                  {"    gamepad1.runRumbleEffect("}
                  <strong>{heroClass}</strong>
                  {".EFFECT);"}
                </span>
                <span className="code-line" style={nth(3)}>
                  {"}"}
                </span>
              </code>
            </pre>
            <dl className="spec">
              <div>
                <dt>File</dt>
                <dd>{heroClass}.java</dd>
              </div>
              <div>
                <dt>Needs</dt>
                <dd>FTC SDK 7 or newer</dd>
              </div>
              <div>
                <dt>Length</dt>
                <dd>
                  {heroMs} ms · {hero.steps.length} steps
                </dd>
              </div>
              <div>
                <dt>Motors</dt>
                <dd>Both</dd>
              </div>
            </dl>
          </div>
        </section>

        <section id="patterns" className="site-section" aria-labelledby="patterns-title">
          <div className="section-head row" data-reveal="">
            <h2 id="patterns-title">{PRESETS.length} patterns to start from</h2>
            <p className="legend">Drawn at true length · one scale · point at one to run it at its real speed</p>
          </div>
          <div className="preset-groups">
            {PRESET_GROUPS.map((group, g) => (
              <div key={group.title} className="preset-group">
                <h3 className="legend" data-reveal="" style={nth(g)}>
                  {group.title}
                </h3>
                <ul>
                  {group.patterns.map((pattern, i) => (
                    <li key={pattern.name} data-reveal="" style={nth(g + i + 1)}>
                      <a
                        className="preset-row"
                        href={studioHref(STUDIO, { pattern })}
                        data-slug={patternSlug(pattern.name)}
                        onClick={leave.follow("Studio")}
                      >
                        <span className="preset-name">{pattern.name}</span>
                        <span className="preset-glyph">
                          <GlyphPlayer pattern={pattern} scaleMs={LONGEST_MS} widthPx={GLYPH_PX} />
                        </span>
                        <span className="preset-ms">{totalDurationMs(pattern)} ms</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section id="checked" className="site-section split" aria-labelledby="checked-title">
          <div className="section-head" data-reveal="">
            <p className="legend">How far it has been checked</p>
            <h2 id="checked-title">Nothing has been felt on a robot yet.</h2>
            <p>
              We're a high-school team. Every claim here says how it was checked, and this table changes when a real controller does.
            </p>
            <ul className="evidence-key" aria-label="Key">
              <li>
                <EvidenceTag evidence="not-tested" />
              </li>
              <li>
                <EvidenceTag evidence="software">Simulated or software-tested</EvidenceTag>
              </li>
              <li>
                <EvidenceTag evidence="physical" />
              </li>
            </ul>
          </div>
          <div className="table-scroll" data-reveal="" style={nth(1)}>
            <table className="support-table site-table">
              <thead>
                <tr>
                  <th scope="col">Part</th>
                  <th scope="col">Works with</th>
                  <th scope="col">Checked</th>
                </tr>
              </thead>
              <tbody>
                {[...ROBOT_SUPPORT, ...PREVIEW_SUPPORT].map((row, i) => (
                  <tr key={row.name} style={nth(i)}>
                    <th scope="row">{row.name}</th>
                    <td>
                      {row.works}
                      <span className="row-limits">{row.limits}</span>
                    </td>
                    <td>
                      <EvidenceTag evidence={row.evidence} />
                      <span className="row-limits">{row.evidenceNote}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <Closing motion={motion} visible={visible} follow={leave.follow} />
      </main>

      <SiteFooter studio={STUDIO} />
      <LeaveCurtain to={leave.leaving?.to ?? null} />
    </>
  );
}

/**
 * The page ends on Endgame, the pattern that says time is running out: its steps rise when the
 * section comes into view, it plays once, and the invitation stands beside it.
 */
function Closing({
  motion,
  visible,
  follow,
}: {
  motion: boolean;
  visible: boolean;
  follow: ReturnType<typeof useLeave>["follow"];
}) {
  const section = useRef<HTMLElement>(null);
  const seen = useInView(section, { threshold: 0.45, once: true });
  const [risen, setRisen] = useState(false);
  const endgameMs = totalDurationMs(ENDGAME);

  useEffect(() => {
    if (!seen) return;
    const timer = window.setTimeout(() => setRisen(true), 1100);
    return () => window.clearTimeout(timer);
  }, [seen]);

  const loop = usePatternLoop(endgameMs, { autoplay: motion && risen, allowed: visible, plays: 1, gapMs: 0 });

  return (
    <section className="closing" ref={section} data-seen={seen || undefined} aria-labelledby="closing-title">
      <div className="closing-band">
        <p className="legend">
          <span className="legend-number">{ENDGAME.name}</span> · {endgameMs} ms · {ENDGAME.description}
        </p>
        <PatternScope
          pattern={ENDGAME}
          elapsedMs={loop.elapsedMs}
          label={`${ENDGAME.name}: three steps over ${endgameMs} milliseconds, building to full strength.`}
        />
      </div>
      <div className="closing-copy">
        <h2 id="closing-title">Make your first pattern.</h2>
        <div className="hero-actions">
          <a className="button primary" href={START} onClick={follow("Start")}>
            Start a pattern →
          </a>
          <a className="button" href={STUDIO} onClick={follow("Studio")}>
            Open Studio
          </a>
        </div>
      </div>
    </section>
  );
}
