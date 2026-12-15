import { Component, lazy, Suspense, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Pattern } from "../domain/pattern";
import { channelState, MOTORS } from "./channels";
import { Controller2D } from "./Controller2D";

// three.js and React Three Fiber load only when the 3D view is actually shown.
const ControllerScene = lazy(() => import("./ControllerScene"));

interface Props {
  /** The pattern as it plays: after Intensity and Speed, as the preview engine plays it. */
  played: Pattern;
  /** The preview engine's playhead, the same value the timeline draws from, or null when stopped. */
  elapsedMs: number | null;
  /** The selected step, shown while stopped. */
  selected: number;
}

const MODE_KEY = "signal.studio.spatial-mode";
const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(callback: () => void) {
  const query = window.matchMedia?.(REDUCED);
  query?.addEventListener("change", callback);
  return () => query?.removeEventListener("change", callback);
}

const readReduced = () => window.matchMedia?.(REDUCED).matches ?? false;

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function loadMode(): "3d" | "2d" {
  try {
    return window.localStorage.getItem(MODE_KEY) === "2d" ? "2d" : "3d";
  } catch {
    return "3d";
  }
}

/**
 * The spatial view: where on a controller each motor is, and what it is doing now.
 * An optional, self-contained module. It reads the pattern and the preview engine's playhead
 * and changes nothing, so turning it off leaves Studio exactly as it was. If 3D is not
 * available, fails or runs slowly, it falls back to a 2D drawing showing the same values.
 *
 * Every number here is exact. The picture is a simulation: it shows which motor is running and
 * how strongly, not how a real motor moves.
 */
export function SpatialView({ played, elapsedMs, selected }: Props) {
  const reducedMotion = useSyncExternalStore(subscribeReduced, readReduced, () => false);
  const [webgl] = useState(webglAvailable);
  const [mode, setMode] = useState(loadMode);
  const [problem, setProblem] = useState<string | null>(webgl ? null : "This browser cannot show 3D, so this is the 2D view.");
  const [resetSignal, setResetSignal] = useState(0);
  const state = channelState(played, elapsedMs, selected);
  const show3d = mode === "3d" && problem === null;

  function choose(next: "3d" | "2d") {
    setMode(next);
    try {
      window.localStorage.setItem(MODE_KEY, next);
    } catch {
      // Only a preference.
    }
  }

  const twoD = <Controller2D state={state} reducedMotion={reducedMotion} />;
  const status = state.playing
    ? state.index === -1
      ? "Playing · finishing"
      : `Playing · step ${state.index + 1} of ${state.count} · ${Math.round(state.startMs)}–${Math.round(state.endMs)} ms`
    : `Stopped · showing step ${state.index + 1} of ${state.count}`;

  return (
    <section className="spatial" aria-label="Spatial view, a simulation">
      <div className="spatial-stage" data-mode={show3d ? "3d" : "2d"}>
        {show3d ? (
          <SceneBoundary fallback={twoD} onError={() => setProblem("3D could not start here, so this is the 2D view.")}>
            <Suspense fallback={twoD}>
              <div className="spatial-canvas">
                <ControllerScene
                  state={state}
                  reducedMotion={reducedMotion}
                  resetSignal={resetSignal}
                  onSlow={() => setProblem("3D was running slowly, so this is the 2D view. The editor comes first.")}
                />
              </div>
            </Suspense>
          </SceneBoundary>
        ) : (
          twoD
        )}
        <span className="spatial-badge legend legend-ink">Simulation</span>
        <div className="spatial-tools">
          <div className="segmented" role="group" aria-label="View">
            <button
              type="button"
              className="small"
              aria-pressed={show3d}
              disabled={!webgl}
              data-hint="A 3D controller you can turn. Loads only when chosen."
              onClick={() => {
                setProblem(webgl ? null : problem);
                choose("3d");
              }}
            >
              3D
            </button>
            <button
              type="button"
              className="small"
              aria-pressed={!show3d}
              data-hint="A light 2D drawing showing the same values."
              onClick={() => choose("2d")}
            >
              2D
            </button>
          </div>
          {show3d && (
            <button
              type="button"
              className="small"
              data-hint="Turn the controller back to the starting view."
              onClick={() => setResetSignal((n) => n + 1)}
            >
              Reset view
            </button>
          )}
        </div>
      </div>

      <div className="spatial-side">
        <p className="data spatial-status" aria-live="off">
          {status}
        </p>
        {MOTORS.map((motor, index) => {
          const power = index === 0 ? state.motor1 : state.motor2;
          return (
            <div key={motor.key} className="motor-readout" data-on={power > 0 || undefined} data-playing={state.playing || undefined}>
              <p className="legend">
                {motor.name} · {motor.side}
              </p>
              <p className="readout">
                {power > 0 ? Math.round(power * 100) : "Off"}
                {power > 0 && <span className="unit">%</span>}
              </p>
              <span className="motor-meter" aria-hidden="true">
                <span style={{ width: `${power * 100}%` }} />
              </span>
              <p className="note">{motor.character}</p>
            </div>
          );
        })}
        <p className="note spatial-note">
          {problem ? `${problem} ` : show3d ? "Drag to turn it, scroll to zoom. " : ""}A simulation of which motor runs and how
          strongly, not of how any controller feels. Real motors take time to spin up and stop, and controllers place and tune
          them differently.
        </p>
        {show3d && (
          // CC BY 4.0 asks for the title, author, licence and a note that it was changed.
          <p className="note spatial-credit">
            3D model:{" "}
            <a className="link" href="https://skfb.ly/pyYTp" target="_blank" rel="noreferrer">
              “PS5 Controller”
            </a>{" "}
            by Taohid Animation,{" "}
            <a className="link" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
              CC BY 4.0
            </a>
            . Simplified and recoloured, logo removed.
          </p>
        )}
      </div>
    </section>
  );
}

/** If the 3D view throws (no GPU, lost context, a failed download), show 2D instead. */
class SceneBoundary extends Component<{ fallback: ReactNode; onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
