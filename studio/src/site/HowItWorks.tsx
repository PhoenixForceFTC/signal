import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BitTag } from "../components/Glyphs";
import { PatternGlyph } from "../components/PatternGlyph";
import { javaClassName, toJava } from "../domain/java";
import { totalDurationMs, type Pattern } from "../domain/pattern";
import { PRESETS } from "../domain/presets";
import { stepStarts } from "../domain/timeline";
import { LEARN_PATTERN } from "../learn/lessons";
import { channelState } from "../spatial/channels";
import { Controller2D } from "../spatial/Controller2D";
import { easeInOutCubic, easeOutExpo, lerp, segment } from "./motion";
import { PatternScope } from "./Site";
import { useInView, useMedia, useSequence } from "./useMotion";

/**
 * "How it works": Studio's four actions, told by scrolling. On a wide screen the steps scroll
 * past a sticky stage, and the step in the middle of the screen acts itself out there: choosing
 * a preset, dragging a step, playing it, copying the Java. On a narrow screen each step carries
 * its own diagram, which plays when it comes into view. Each diagram plays once on arrival and
 * holds its last frame; with Motion off it shows only that last frame.
 *
 * The diagrams are drawings of Studio, hidden from screen readers: the text says it all.
 */

const PATTERN = LEARN_PATTERN;
const CLASS_NAME = javaClassName(PATTERN.name);
/** The SDK's TeamCode folder, as Studio's Export rail names it. */
const TEAMCODE = "TeamCode/…/teamcode/";

const STEPS = [
  { n: 1, name: "Choose", text: "Start from a preset drawn at its true length, or from a blank pulse. Fifteen are built in." },
  { n: 2, name: "Customize", text: "Height is strength, width is time. Drag a step's top edge or its right edge, or type exact values." },
  { n: 3, name: "Experience", text: "Play it on a controller, a phone or the screen. No hardware needed to start." },
  { n: 4, name: "Export", text: "Copy one Java file for the FTC SDK, or a pattern for SIGNAL Core, and save it in TeamCode." },
] as const;

export function HowItWorks({ motion }: { motion: boolean }) {
  const wide = useMedia("(min-width: 1101px)");
  const section = useRef<HTMLElement>(null);
  const inView = useInView(section, { threshold: 0 });
  const blocks = useRef<(HTMLLIElement | null)[]>([]);
  const [active, setActive] = useState(0);

  // On a wide screen, the step crossing the middle of the screen is the one on stage.
  useEffect(() => {
    if (!wide || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { rootMargin: "-46% 0px -53% 0px" },
    );
    blocks.current.forEach((block) => {
      if (block) observer.observe(block);
    });
    return () => observer.disconnect();
  }, [wide]);

  return (
    <section id="how" className="how" ref={section} aria-labelledby="how-title" data-wide={wide || undefined}>
      <div className="how-inner">
        <div className="section-head how-head" data-reveal="">
          <p className="legend">How it works</p>
          <h2 id="how-title">Four actions, one screen</h2>
          <p>Studio is a single screen. A first pattern takes about 30 seconds.</p>
        </div>
        <ol className="how-steps">
          {STEPS.map((step, index) => (
            <li
              key={step.n}
              className="how-step"
              data-index={index}
              data-current={(wide && index === active) || undefined}
              ref={(element) => {
                blocks.current[index] = element;
              }}
            >
              <div className="how-step-copy" data-reveal="">
                <p className="how-number" aria-hidden="true">
                  0{step.n}
                </p>
                <BitTag value={step.n} bits={3} width={30} label={`Step ${step.n}`} />
                <h3>{step.name}</h3>
                <p>{step.text}</p>
              </div>
              {!wide && <InlineDiagram index={index} motion={motion} />}
            </li>
          ))}
        </ol>
        {wide && (
          <div className="how-stage" aria-hidden="true">
            <div className="how-stage-frame">
              {STEPS.map((step, index) => (
                <Diagram key={step.n} index={index} active={inView && index === active} motion={motion} />
              ))}
            </div>
            <div className="how-stage-foot legend">
              <span>
                <span className="legend-number">0{active + 1}</span> / 04 · {STEPS[active]?.name}
              </span>
              <span className="how-ticks">
                {STEPS.map((step, index) => (
                  <span key={step.n} data-on={index === active || undefined} />
                ))}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function InlineDiagram({ index, motion }: { index: number; motion: boolean }) {
  const frame = useRef<HTMLDivElement>(null);
  const seen = useInView(frame, { threshold: 0.45, once: true });
  return (
    <div className="how-inline" ref={frame} aria-hidden="true">
      <Diagram index={index} active={seen} motion={motion} />
    </div>
  );
}

function Diagram({ index, active, motion }: { index: number; active: boolean; motion: boolean }) {
  const props = { active, motion };
  return (
    <div className="how-diagram" data-active={active || undefined}>
      {index === 0 && <ChooseDiagram {...props} />}
      {index === 1 && <CustomizeDiagram {...props} />}
      {index === 2 && <ExperienceDiagram {...props} />}
      {index === 3 && <ExportDiagram {...props} />}
    </div>
  );
}

interface DiagramProps {
  readonly active: boolean;
  readonly motion: boolean;
}

// ---------- 01 Choose: the selection steps down the library and opens Object acquired ----------

const LIBRARY = ["Short tap", "Double tap", "Action completed", "Object acquired", "Shooter ready", "Endgame"]
  .map((name) => PRESETS.find((pattern) => pattern.name === name))
  .filter((pattern): pattern is Pattern => pattern !== undefined);
const CHOSEN = Math.max(0, LIBRARY.indexOf(PATTERN));
const LIBRARY_MS = Math.max(...LIBRARY.map(totalDurationMs));

function ChooseDiagram({ active, motion }: DiagramProps) {
  const t = useSequence(active, 2600, motion);
  const selected = Math.min(CHOSEN, Math.floor(t / 340));
  const opened = t >= CHOSEN * 340 + 380;
  const grow = easeOutExpo(segment(t, CHOSEN * 340 + 420, CHOSEN * 340 + 1500));
  const starts = stepStarts(PATTERN);
  const total = totalDurationMs(PATTERN);
  return (
    <>
      <DiagramHead name="01 Choose · Library" readout={opened ? `Opened · ${PATTERN.name}` : `${PRESETS.length} presets`} />
      <div className="dg-choose">
        <div className="dg-library" style={{ "--row": selected } as CSSProperties}>
          <span className="dg-selection" data-pressed={opened || undefined} />
          <ul>
            {LIBRARY.map((pattern, i) => (
              <li key={pattern.name} data-selected={i === selected || undefined}>
                <span>{pattern.name}</span>
                <PatternGlyph pattern={pattern} scaleMs={LIBRARY_MS} widthPx={72} />
              </li>
            ))}
          </ul>
        </div>
        <div className="dg-opened">
          <p className="legend legend-ink">{PATTERN.name}</p>
          <div className="dg-bars">
            {PATTERN.steps.map((step, i) => (
              <span
                key={i}
                style={{
                  left: `${((starts[i] ?? 0) / total) * 100}%`,
                  width: `${(step.durationMs / total) * 100}%`,
                  height: `${Math.max(step.motor1, step.motor2) * 100 * easeOutExpo(segment(grow, i * 0.18, 0.64 + i * 0.18))}%`,
                }}
              />
            ))}
          </div>
          <p className="legend">{total} ms · drawn at true length</p>
        </div>
      </div>
    </>
  );
}

// ---------- 02 Customize: a step's top edge is dragged up, then the last step's right edge out ----------

const SCALE_MS = 420;

function CustomizeDiagram({ active, motion }: DiagramProps) {
  const t = useSequence(active, 3300, motion);
  const lift = easeInOutCubic(segment(t, 350, 1350));
  const stretch = easeInOutCubic(segment(t, 1750, 2750));
  const strength = lerp(0.6, 0.85, lift);
  const length = Math.round(lerp(180, 240, stretch));
  const steps = PATTERN.steps.map((step, i) =>
    i === 1 ? { ...step, motor1: strength, motor2: strength } : i === 2 ? { ...step, durationMs: length } : step,
  );
  const edited = { ...PATTERN, steps };
  const starts = stepStarts(edited);
  const total = totalDurationMs(edited);
  const dragging = t > 250 && t < 1450 ? 1 : t > 1650 && t < 2850 ? 2 : null;
  return (
    <>
      <DiagramHead name="02 Customize · Timeline" readout={`${total} ms · ${steps.length} steps`} />
      <div className="dg-timeline" style={{ "--scale": SCALE_MS } as CSSProperties}>
        <div className="dg-lane">
          {steps.map((step, i) => {
            const x = starts[i] ?? 0;
            const power = Math.max(step.motor1, step.motor2);
            return (
              <span
                key={i}
                className="dg-step"
                data-held={dragging === i || undefined}
                style={{ left: `${(x / SCALE_MS) * 100}%`, width: `${(step.durationMs / SCALE_MS) * 100}%`, height: `${power * 100}%` }}
              >
                {i === 1 && t > 250 && <span className="dg-handle dg-handle-top" data-held={dragging === 1 || undefined} />}
                {i === 2 && t > 1650 && <span className="dg-handle dg-handle-side" data-held={dragging === 2 || undefined} />}
                {i === 1 && t > 250 && <span className="dg-readout">Strength {Math.round(strength * 100)}%</span>}
                {i === 2 && t > 1650 && <span className="dg-readout">Length {length} ms</span>}
              </span>
            );
          })}
        </div>
        <div className="dg-axis legend">
          {[0, 100, 200, 300, 400].map((ms) => (
            <span key={ms} style={{ left: `${(ms / SCALE_MS) * 100}%` }}>
              {ms}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}

// ---------- 03 Experience: Play is pressed, and the pattern plays twice ----------

const PLAYS = [600, 1500];

function ExperienceDiagram({ active, motion }: DiagramProps) {
  const t = useSequence(active, 2400, motion);
  const total = totalDurationMs(PATTERN);
  const start = PLAYS.find((at) => t >= at && t < at + total);
  const elapsedMs = start === undefined ? null : t - start;
  const pressed = PLAYS.some((at) => t >= at - 120 && t < at);
  return (
    <>
      <DiagramHead name="03 Experience · Preview" readout={elapsedMs === null ? "Stopped" : `${Math.round(elapsedMs)} ms`} />
      <div className="dg-experience">
        <PatternScope pattern={PATTERN} elapsedMs={elapsedMs} label="" />
        <div className="dg-experience-foot">
          <span className="dg-button" data-pressed={pressed || undefined} data-playing={elapsedMs !== null || undefined}>
            {elapsedMs !== null ? "■ Stop" : "▶ Play"}
          </span>
          <div className="dg-controller">
            <Controller2D state={channelState(PATTERN, elapsedMs, PATTERN.steps.length - 1)} reducedMotion={!motion} />
          </div>
        </div>
      </div>
    </>
  );
}

// ---------- 04 Export: the class is written out, Copy Java is pressed, it goes in TeamCode ----------

const JAVA = (() => {
  const lines = toJava(PATTERN).split("\n");
  const from = lines.findIndex((line) => line.startsWith("public final class"));
  const to = lines.findIndex((line) => line.trim() === ".build();");
  return lines.slice(from, to + 1).join("\n");
})();

function ExportDiagram({ active, motion }: DiagramProps) {
  const t = useSequence(active, 3000, motion);
  const typed = Math.round(JAVA.length * segment(t, 250, 1650));
  const copied = t >= 2050;
  const saved = t >= 2400;
  return (
    <>
      <DiagramHead name="04 Export · FTC SDK" readout={`${CLASS_NAME}.java`} />
      <div className="dg-export">
        <pre>
          <code>
            {JAVA.slice(0, typed)}
            {typed < JAVA.length && <span className="dg-caret" />}
          </code>
        </pre>
        <div className="dg-export-foot">
          <span className="dg-button dg-copy" data-pressed={(t >= 1900 && t < 2050) || undefined} data-done={copied || undefined}>
            {copied ? "Copied" : "Copy Java"}
          </span>
          <p className="dg-saved" data-on={saved || undefined}>
            Saved as <span className="mono">{TEAMCODE + CLASS_NAME}.java</span>
          </p>
        </div>
      </div>
    </>
  );
}

function DiagramHead({ name, readout }: { name: string; readout: string }) {
  return (
    <div className="dg-head legend">
      <span className="legend-ink">{name}</span>
      <span>{readout}</span>
    </div>
  );
}
