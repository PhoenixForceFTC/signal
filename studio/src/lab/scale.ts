/**
 * Axis helpers for Lab's charts. Plain functions, so the numbers a chart draws can be tested.
 */

/** Rounded tick values covering [min, max], about `count` of them, at 1, 2 or 5 × 10^n steps. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    return niceTicks(min - pad, max + pad, count);
  }
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  const rough = (high - low) / Math.max(1, count - 1);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 5, 10].find((multiple) => multiple * power >= rough) ?? 10) * power;
  const first = Math.floor(low / step) * step;
  const ticks: number[] = [];
  // Steps until the last tick reaches the top of the data, so every value sits inside the axis.
  for (let value = first; ticks.length < 50; value += step) {
    ticks.push(Number(value.toPrecision(12)));
    if (value >= high - step * 1e-9) break;
  }
  return ticks;
}

/** Maps a value in the domain to a position in the range, linearly. */
export function linear(domain: readonly [number, number], range: readonly [number, number]): (value: number) => number {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0 || 1;
  return (value) => r0 + ((value - d0) / span) * (r1 - r0);
}
