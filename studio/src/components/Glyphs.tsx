/**
 * The 10100 Labs marks Studio uses, drawn from the logo's module grid:
 * a module is 40 units wide, with 10 units between modules.
 */

/** The SIGNAL product glyph: five modules rising and falling like an intensity envelope. */
const SIGNAL_HEIGHTS = [40, 80, 120, 80, 40];

/**
 * `level`, 0 to 1, makes the glyph a small meter during playback: every module scales with the
 * strength of the step playing now, so the mark itself shows what the controller is doing.
 */
export function SignalGlyph({ width = 40, level = null }: { width?: number; level?: number | null }) {
  const scale = level === null ? 1 : 0.2 + 0.8 * level;
  return (
    <svg className="glyph" data-live={level !== null || undefined} viewBox="0 0 240 120" width={width} height={width / 2} aria-hidden="true">
      {SIGNAL_HEIGHTS.map((height, index) => (
        <rect
          key={index}
          x={index * 50}
          y={(120 - height) / 2}
          width={40}
          height={height}
          style={{ transform: `scaleY(${scale})` }}
        />
      ))}
    </svg>
  );
}

/** A number written in the logo's alphabet: a one is a tall module, a zero a square. */
export function BitTag({ value, bits = 5, width = 24, label }: { value: number; bits?: number; width?: number; label: string }) {
  const digits = (value >>> 0).toString(2).padStart(bits, "0").split("");
  const viewWidth = bits * 50 - 10;
  return (
    <svg className="glyph" viewBox={`0 0 ${viewWidth} 120`} width={width} height={(width * 120) / viewWidth} role="img" aria-label={label}>
      {digits.map((digit, index) =>
        digit === "1" ? (
          <rect key={index} x={index * 50} y={0} width={40} height={120} />
        ) : (
          <rect key={index} x={index * 50} y={40} width={40} height={40} />
        ),
      )}
    </svg>
  );
}
