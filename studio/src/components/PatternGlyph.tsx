import type { Pattern } from "../domain/pattern";
import { stepStarts } from "../domain/timeline";

interface Props {
  pattern: Pattern;
  /** How much time the full width stands for. Shared across a list, so lengths can be compared. */
  scaleMs: number;
  /** The drawn width in pixels, used to keep a one-pixel gap between touching pulses. */
  widthPx: number;
}

/**
 * A pattern at its true length, in the logo's module language: each pulse is a block whose
 * height is the stronger motor. A short tap looks short and a long buzz looks long.
 */
export function PatternGlyph({ pattern, scaleMs, widthPx }: Props) {
  const starts = stepStarts(pattern);
  const msPerPixel = scaleMs / widthPx;
  return (
    <svg className="pattern-glyph" viewBox={`0 0 ${scaleMs} 1`} preserveAspectRatio="none" aria-hidden="true">
      {pattern.steps.map((step, index) => {
        const power = Math.max(step.motor1, step.motor2);
        if (power === 0) return null;
        const next = pattern.steps[index + 1];
        const touchesNext = next !== undefined && Math.max(next.motor1, next.motor2) > 0;
        const width = Math.max(msPerPixel * 1.5, step.durationMs - (touchesNext ? msPerPixel : 0));
        const height = Math.max(0.2, power);
        return <rect key={index} x={starts[index]} y={1 - height} width={width} height={height} shapeRendering="crispEdges" />;
      })}
    </svg>
  );
}
