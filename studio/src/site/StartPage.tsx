import { useEffect, useRef, useState, type CSSProperties } from "react";
import { EvidenceTag } from "../components/Brand";
import { studioHref, type HandoffTarget } from "../domain/handoff";
import { coreRegisterLine, coreWhenLine, javaClassName } from "../domain/java";
import { totalDurationMs } from "../domain/pattern";
import { PRESETS } from "../domain/presets";
import { OUTPUT_INFO } from "../preview/capabilities";
import { usePreview } from "../preview/usePreview";
import { channelState } from "../spatial/channels";
import { MOMENTS, type Moment } from "./moments";
import { GlyphPlayer, LeaveCurtain, MotionToggle, PatternScope, SiteFooter, SiteMasthead, useLeave, Words } from "./Site";
import { StageView } from "./stage/StageView";
import type { StageAngle } from "./stage/Stage3D";
import { introWanted, StartIntro } from "./StartIntro";
import { motionOn, useMotion } from "./useMotion";

const STUDIO = "../studio/";
const LONGEST_MS = Math.max(...MOMENTS.map((moment) => totalDurationMs(moment.pattern)), ...PRESETS.map(totalDurationMs));
const GLYPH_PX = 96;

type StepId = "moment" | "code" | "open";
const STEPS: readonly { id: StepId; n: string; name: string; angle: StageAngle }[] = [
  { id: "moment", n: "01", name: "Moment", angle: "hero" },
  { id: "code", n: "02", name: "Code", angle: "side" },
  { id: "open", n: "03", name: "Open", angle: "front" },
];

const TARGETS: readonly { id: HandoffTarget; name: string; text: string; needs: string }[] = [
  {
    id: "sdk",
    name: "Plain FTC SDK",
    text: "One Java file, no library. Call it when something happens. The simplest way, and right for most teams.",
    needs: "FTC SDK 7 or newer",
  },
  {
    id: "core",
    name: "SIGNAL Core",
    text: "Priorities, cooldowns and edge detection, so a pattern never restarts every loop. Needs SIGNAL Core in TeamCode.",
    needs: "SIGNAL Core in TeamCode, FTC SDK 7 or newer",
  },
];

/** What the robot code will look like, so the choice is concrete before Studio opens. */
function codeFor({ pattern, condition }: Moment, target: HandoffTarget): string {
  if (target === "core") {
    return [
      "// once, in init()",
      "Signal signal = new Signal(gamepad1);",
      coreRegisterLine(pattern),
      "",
      "// every loop",
      coreWhenLine(pattern).replace("condition", condition),
      "signal.update();",
    ].join("\n");
  }
  return [
    "// in the loop: rumble once, when it starts being true",
    `boolean now = ${condition};`,
    "if (now && !before) {",
    `    gamepad1.runRumbleEffect(${javaClassName(pattern.name)}.EFFECT);`,
    "}",
    "before = now;",
  ].join("\n");
}

/** Numbers a run of arriving elements for the CSS stagger. */
const nth = (index: number) => ({ "--i": index }) as CSSProperties;

/**
 * Start: a three-question set-up for a first visit. It asks in FTC terms (what happens on the
 * field, how the team writes code), plays the pattern as soon as it is picked, and opens
 * Studio with that pattern and export target ready. Nothing is stored, and every screen has a
 * way straight into Studio, so it never stands between anyone and the editor.
 *
 * Motion: a short opening once per session, a camera move to a new angle for each question,
 * and questions that leave and arrive. All of it follows the Motion setting. See
 * docs/design/motion.md.
 */
export function StartPage() {
  const [step, setStep] = useState<StepId>("moment");
  const [moment, setMoment] = useState<Moment>(MOMENTS[0] as Moment);
  const [target, setTarget] = useState<HandoffTarget>("sdk");
  const [intro, setIntro] = useState<"playing" | "lifted" | "done" | "off">(() => (introWanted(motionOn()) ? "playing" : "off"));
  const [changing, setChanging] = useState(false);
  const motion = useMotion();
  const leave = useLeave(motion);
  const preview = usePreview();
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const pattern = moment.pattern;
  const index = STEPS.findIndex((s) => s.id === step);
  const elapsedMs = preview.state.elapsedMs;
  const output = OUTPUT_INFO[preview.target.output];
  const studio = studioHref(STUDIO, { pattern, target });
  const className = javaClassName(pattern.name, target === "core" ? "Pattern" : "Rumble");
  const ready = intro !== "playing";

  // While the opening plays, the masthead's own glyph waits for the big one to land on it.
  useEffect(() => {
    const root = document.documentElement;
    if (intro === "playing" || intro === "lifted") root.dataset.intro = "";
    else delete root.dataset.intro;
    return () => {
      delete root.dataset.intro;
    };
  }, [intro]);

  // Each new question takes focus, so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: motion ? "smooth" : "auto" });
  }, [step, motion]);

  function choose(next: Moment) {
    setMoment(next);
    // Picking a moment plays it: the click is the user gesture a controller or phone needs.
    preview.play(next.pattern);
  }

  function go(next: StepId) {
    if (changing) return;
    preview.stop();
    if (!motion) {
      setStep(next);
      return;
    }
    // The question leaves, then the next one arrives as the camera moves.
    setChanging(true);
    window.setTimeout(() => {
      setChanging(false);
      setStep(next);
    }, 200);
  }

  const angle = STEPS[index]?.angle ?? "hero";
  const opening = intro === "off" ? null : intro !== "playing";

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteMasthead home="../">
        <ol className="start-progress" aria-label="Set-up steps">
          {STEPS.map((s, i) => (
            <li key={s.id} aria-current={s.id === step ? "step" : undefined} data-done={i < index || undefined}>
              {i < index ? (
                <button type="button" className="link start-progress-link" onClick={() => go(s.id)}>
                  <span className="legend-number">{s.n}</span> {s.name}
                </button>
              ) : (
                <span>
                  <span className="legend-number">{s.n}</span> {s.name}
                </span>
              )}
            </li>
          ))}
        </ol>
        <MotionToggle />
        <a className="site-skip" href={STUDIO} onClick={leave.follow("Studio")}>
          Skip to Studio →
        </a>
      </SiteMasthead>

      <main id="main" className="start" data-step={step} data-ready={ready || undefined}>
        <div className="start-question" key={step} data-leaving={changing || undefined}>
          {step === "moment" && (
            <>
              <p className="legend" data-reveal="" style={nth(0)}>
                <span className="legend-number">01</span> of 03 · The moment
              </p>
              <h1 ref={heading} tabIndex={-1}>
                <Words text="What should your driver feel?" />
              </h1>
              <p className="lede" data-reveal="" style={nth(3)}>
                Pick what happens on the field. Each one has a pattern built for it, and it plays as you pick.
              </p>
              <fieldset className="choices">
                <legend className="visually-hidden">The moment</legend>
                {MOMENTS.map((m, i) => {
                  const checked = m.id === moment.id;
                  return (
                    <label key={m.id} className="choice" data-checked={checked || undefined} data-reveal="" style={nth(4 + i)}>
                      <input type="radio" name="moment" value={m.id} checked={checked} onChange={() => choose(m)} />
                      <span className="choice-text">
                        <span className="choice-name">{m.label}</span>
                        <span className="choice-detail">{m.pattern.name}</span>
                      </span>
                      <span className="choice-glyph">
                        <GlyphPlayer pattern={m.pattern} scaleMs={LONGEST_MS} widthPx={GLYPH_PX} elapsedMs={checked ? elapsedMs : null} />
                      </span>
                    </label>
                  );
                })}
              </fieldset>
              <div className="start-actions" data-reveal="" style={nth(13)}>
                <button type="button" className="primary" onClick={() => go("code")}>
                  Next: your code →
                </button>
              </div>
            </>
          )}

          {step === "code" && (
            <>
              <p className="legend" data-reveal="" style={nth(0)}>
                <span className="legend-number">02</span> of 03 · Your code
              </p>
              <h1 ref={heading} tabIndex={-1}>
                <Words text="How does your team write robot code?" />
              </h1>
              <p className="lede" data-reveal="" style={nth(4)}>
                This decides what Studio exports. You can change it later in Studio's Export rail.
              </p>
              <fieldset className="choices">
                <legend className="visually-hidden">Export target</legend>
                {TARGETS.map((t, i) => (
                  <label
                    key={t.id}
                    className="choice choice-tall"
                    data-checked={t.id === target || undefined}
                    data-reveal=""
                    style={nth(5 + i)}
                  >
                    <input type="radio" name="target" value={t.id} checked={t.id === target} onChange={() => setTarget(t.id)} />
                    <span className="choice-text">
                      <span className="choice-name">{t.name}</span>
                      <span className="choice-detail">{t.text}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <p className="start-hint" data-reveal="" style={nth(7)}>
                Not sure? Choose Plain FTC SDK.
              </p>
              <figure className="start-code" data-reveal="" style={nth(8)}>
                <figcaption className="start-code-head">
                  <span className="legend">What goes in your OpMode</span>
                  <span className="start-hint">
                    <code>{moment.condition}</code> stands for your own robot code.
                  </span>
                </figcaption>
                <pre>
                  {/* Keyed by target, so switching it writes the new code in, line by line. */}
                  <code key={target} className="code-lines">
                    {codeFor(moment, target)
                      .split("\n")
                      .map((line, i) => (
                        <span key={i} className="code-line" style={nth(i)}>
                          {line || " "}
                        </span>
                      ))}
                  </code>
                </pre>
              </figure>
              <div className="start-actions" data-reveal="" style={nth(9)}>
                <button type="button" onClick={() => go("moment")}>
                  ← Back
                </button>
                <button type="button" className="primary" onClick={() => go("open")}>
                  Next: open it →
                </button>
              </div>
            </>
          )}

          {step === "open" && (
            <>
              <p className="legend" data-reveal="" style={nth(0)}>
                <span className="legend-number">03</span> of 03 · Ready
              </p>
              <h1 ref={heading} tabIndex={-1}>
                <Words text={`${pattern.name} is ready to shape.`} />
              </h1>
              <p className="lede" data-reveal="" style={nth(4)}>
                Studio opens with it loaded. Make it yours, feel it, then copy the Java.
              </p>
              <dl className="spec" data-reveal="" style={nth(5)}>
                <div>
                  <dt>Moment</dt>
                  <dd>{moment.label}</dd>
                </div>
                <div>
                  <dt>Pattern</dt>
                  <dd>
                    {pattern.name} · {totalDurationMs(pattern)} ms · {pattern.steps.length} steps
                  </dd>
                </div>
                <div>
                  <dt>File</dt>
                  <dd className="mono">{className}.java</dd>
                </div>
                <div>
                  <dt>Needs</dt>
                  <dd>{TARGETS.find((t) => t.id === target)?.needs}</dd>
                </div>
              </dl>
              <ol className="start-next">
                <li data-reveal="" style={nth(6)}>
                  <span className="legend legend-ink">02 Customize</span> Drag a step's top edge for strength, its right edge for
                  length.
                </li>
                <li data-reveal="" style={nth(7)}>
                  <span className="legend legend-ink">03 Experience</span> Press Play, or Space.
                </li>
                <li data-reveal="" style={nth(8)}>
                  <span className="legend legend-ink">04 Export</span> Copy Java, and save it in TeamCode.
                </li>
              </ol>
              <div className="start-actions" data-reveal="" style={nth(9)}>
                <button type="button" onClick={() => go("code")}>
                  ← Back
                </button>
                <a className="button primary start-open" href={studio} onClick={leave.follow("Studio")}>
                  Open Studio with {pattern.name} →
                </a>
              </div>
              <p className="start-tour" data-reveal="" style={nth(10)}>
                Never used SIGNAL before?{" "}
                <a href={studioHref(STUDIO, { target, learn: true })} onClick={leave.follow("the guided tour")}>
                  Take the guided tour instead (<span className="duration">90 s</span>)
                </a>
                . It builds Object acquired step by step in the real editor.
              </p>
            </>
          )}
        </div>

        <aside className="start-preview" aria-label="Preview">
          <div className="start-preview-head">
            <p className="legend">
              <span className="legend-number">03</span> Experience
            </p>
            <p className="legend">{elapsedMs === null ? "Stopped" : `${Math.round(elapsedMs)} ms`}</p>
          </div>
          <div className="start-stage">
            <StageView
              state={channelState(pattern, elapsedMs, pattern.steps.length - 1)}
              motion={motion}
              angle={angle}
              opening={opening}
              label={`A controller, simulated, showing ${pattern.name} on its two motors.`}
            />
          </div>
          <div className="start-title">
            <p className="start-title-name">{pattern.name}</p>
            <p className="start-title-desc">{pattern.description}</p>
          </div>
          <PatternScope pattern={pattern} elapsedMs={elapsedMs} label={`${pattern.name}, ${totalDurationMs(pattern)} milliseconds`} />
          <div className="start-play">
            <button
              type="button"
              className="play"
              data-playing={preview.state.playing || undefined}
              onClick={() => (preview.state.playing ? preview.stop() : preview.play(pattern))}
            >
              {preview.state.playing ? "■ Stop" : "▶ Play"}
            </button>
            <div className="start-play-info">
              <p className="start-output" data-state={preview.state.playing ? "live" : undefined}>
                <span className="lamp-light" aria-hidden="true" />
                {output.label}
              </p>
              <p className="start-output-note">{output.limits}</p>
              <EvidenceTag evidence="simulated">The controller on screen is a simulation</EvidenceTag>
            </div>
          </div>
        </aside>
      </main>

      <SiteFooter studio={STUDIO} />
      {(intro === "playing" || intro === "lifted") && (
        <StartIntro onLift={() => setIntro((now) => (now === "playing" ? "lifted" : now))} onDone={() => setIntro("done")} />
      )}
      <LeaveCurtain to={leave.leaving?.to ?? null} />
    </>
  );
}
