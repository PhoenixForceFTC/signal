import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { MOTORS, type ChannelState } from "../../spatial/channels";
import { Controller2D } from "../../spatial/Controller2D";
import type { StageAngle } from "./Stage3D";

// three.js loads only once the page has drawn, and never when 3D can't or shouldn't run.
const Stage3D = lazy(() => import("./Stage3D"));

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/** The visitor asked their browser to save data: keep to the 2D drawing. */
function savingData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return connection?.saveData === true;
}

interface Props {
  readonly state: ChannelState;
  readonly motion: boolean;
  readonly angle: StageAngle;
  /** See Stage3D: false holds the plan view, true cranes to `angle`, null arrives on its own. */
  readonly opening?: boolean | null;
  readonly turnRef?: RefObject<number>;
  readonly wakeRef?: RefObject<(() => void) | null>;
  /** What the stage shows, for screen readers. */
  readonly label: string;
}

/**
 * The controller stage on the public pages. The 2D drawing shows at once and stays if WebGL is
 * missing, Save-Data is on, or 3D fails or runs slowly; otherwise the 3D controller loads when
 * the browser is idle and crossfades in over it. Labels pinned to the grips name each motor
 * and show its strength while it runs.
 */
export function StageView({ state, motion, angle, opening = null, turnRef, wakeRef, label }: Props) {
  const [can3d] = useState(() => webglAvailable() && !savingData());
  const [load, setLoad] = useState(false);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState(false);
  const pins = useRef<(HTMLElement | null)[]>([null, null]);

  useEffect(() => {
    if (!can3d) return;
    const start = () => setLoad(true);
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(start, { timeout: 700 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(start, 250);
    return () => window.clearTimeout(timer);
  }, [can3d]);

  const show3d = can3d && load && !problem;
  const shown = show3d && ready;

  return (
    <div className="stage" data-3d={shown || undefined}>
      <div className="stage-view" role="img" aria-label={label}>
        <div className="stage-2d" aria-hidden="true">
          <Controller2D state={state} reducedMotion={!motion} />
        </div>
        {show3d && (
          <StageBoundary onError={() => setProblem(true)}>
            <Suspense fallback={null}>
              <div className="stage-3d" aria-hidden="true">
                <Stage3D
                  state={state}
                  motion={motion}
                  angle={angle}
                  opening={opening}
                  turnRef={turnRef}
                  wakeRef={wakeRef}
                  pinsRef={pins}
                  onReady={() => setReady(true)}
                  onSlow={() => setProblem(true)}
                />
              </div>
            </Suspense>
          </StageBoundary>
        )}
      </div>
      {shown && (
        <div className="stage-pins" aria-hidden="true">
          {MOTORS.map((motor, index) => {
            const power = index === 0 ? state.motor1 : state.motor2;
            const live = state.playing && power > 0;
            return (
              <span
                key={motor.key}
                className="stage-pin"
                data-side={index === 0 ? "left" : "right"}
                data-live={live || undefined}
                ref={(element) => {
                  pins.current[index] = element;
                }}
              >
                <span className="stage-pin-label">
                  <span className="stage-pin-lamp" />
                  M{index + 1} · {live ? `${Math.round(power * 100)}%` : motor.character.split(",")[0]}
                </span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** The model's licence asks for this wherever it is shown. */
export function StageCredit() {
  return (
    <p className="stage-credit">
      3D controller:{" "}
      <a href="https://skfb.ly/pyYTp" target="_blank" rel="noreferrer">
        “PS5 Controller”
      </a>{" "}
      by Taohid Animation,{" "}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
        CC BY 4.0
      </a>
      . Simplified and recoloured, logo removed.
    </p>
  );
}

/** If 3D throws (no GPU, a lost context, a failed download), the 2D drawing stays. */
class StageBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
