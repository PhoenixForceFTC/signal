import { totalDurationMs, type Pattern } from "../domain/pattern";
import { tickIntervalMs } from "../domain/playback";

interface Props {
  pattern: Pattern;
  elapsedMs: number | null;
  selected: number | null;
  onSelect: (index: number) => void;
}

/** Bar width is time and bar height is motor power. Shows the output, after overall adjustments. */
export function Timeline({ pattern, elapsedMs, selected, onSelect }: Props) {
  const totalMs = totalDurationMs(pattern);
  const percent = (ms: number) => `${(ms / totalMs) * 100}%`;
  const interval = tickIntervalMs(totalMs);
  const ticks = Array.from({ length: Math.floor(totalMs / interval) + 1 }, (_, i) => i * interval);
  const starts = pattern.steps.map((_, index) =>
    pattern.steps.slice(0, index).reduce((sum, step) => sum + step.durationMs, 0),
  );

  return (
    <div className="timeline">
      <div className="lane-labels" aria-hidden="true">
        <span>
          <b>Motor 1</b>Left, heavy
        </span>
        <span>
          <b>Motor 2</b>Right, light
        </span>
      </div>
      <div className="plot">
        {ticks.map((ms) => (
          <span key={ms} className="tick" style={{ left: percent(ms) }} aria-hidden="true">
            {ms / totalMs < 0.9 && ms /* A label this close to the edge would not fit. */}
          </span>
        ))}
        {pattern.steps.map((step, index) => (
          <button
            key={index}
            type="button"
            className="block"
            aria-pressed={index === selected}
            aria-label={`Step ${index + 1}: motor 1 ${asPercent(step.motor1)}, motor 2 ${asPercent(step.motor2)}, ${step.durationMs} milliseconds`}
            style={{ left: percent(starts[index] ?? 0), width: percent(step.durationMs) }}
            onClick={() => onSelect(index)}
          >
            <span className="lane">
              <span className="bar" style={{ height: asPercent(step.motor1) }} />
            </span>
            <span className="lane">
              <span className="bar" style={{ height: asPercent(step.motor2) }} />
            </span>
          </button>
        ))}
        {elapsedMs !== null && <span className="playhead" style={{ left: percent(elapsedMs) }} />}
      </div>
    </div>
  );
}

function asPercent(power: number): string {
  return `${Math.round(power * 100)}%`;
}
