import { totalDurationMs, type Pattern } from "../domain/pattern";
import { stepStarts } from "../domain/timeline";

/** A small picture of a pattern: width is time, height is the stronger motor. */
export function Sparkline({ pattern }: { pattern: Pattern }) {
  const total = totalDurationMs(pattern);
  const starts = stepStarts(pattern);
  return (
    <svg className="sparkline" viewBox={`0 0 ${total} 1`} preserveAspectRatio="none" aria-hidden="true">
      {pattern.steps.map((step, index) => {
        const power = Math.max(step.motor1, step.motor2);
        return (
          <rect
            key={index}
            x={starts[index]}
            y={1 - power}
            width={step.durationMs}
            height={power}
            shapeRendering="crispEdges"
          />
        );
      })}
    </svg>
  );
}
