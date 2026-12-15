import { useCallback, useState } from "react";
import { linear, niceTicks } from "./scale";

/**
 * Lab's charts: drawn in SVG from the same numbers as the tables beside them, which stay the
 * accessible and exact view. Ink on paper, like the rest of SIGNAL; orange is kept for "live".
 */

export interface PairRow {
  readonly label: string;
  readonly a: number | null;
  readonly b: number | null;
}

const ROW = 30;
const TOP = 30;
const BOTTOM = 26;
const LEFT = 76;
const RIGHT = 92;

/** Draws at the real width of its container, so text stays at its set size on any screen. */
function useWidth(initial: number): [(element: HTMLElement | null) => (() => void) | undefined, number] {
  const [width, setWidth] = useState(initial);
  const measure = useCallback((element: HTMLElement | null) => {
    if (!element || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect.width ?? 0);
      if (next > 0) setWidth(next);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [measure, width];
}

/**
 * Before and after for each participant: a hollow dot for the first condition, a filled dot
 * for the second, joined by a line. Each participant is read against themselves.
 */
export function PairChart({
  rows,
  aLabel,
  bLabel,
  format,
  formatDifference,
  title,
}: {
  rows: readonly PairRow[];
  aLabel: string;
  bLabel: string;
  format: (value: number) => string;
  formatDifference: (difference: number) => string;
  title: string;
}) {
  const [measure, chartWidth] = useWidth(680);
  const values = rows.flatMap((row) => [row.a, row.b]).filter((value): value is number => value !== null);
  if (values.length === 0) return null;
  const ticks = niceTicks(Math.min(...values), Math.max(...values), 5);
  const domain: [number, number] = [ticks[0] ?? 0, ticks.at(-1) ?? 1];
  const x = linear(domain, [LEFT, chartWidth - RIGHT]);
  const height = TOP + rows.length * ROW + BOTTOM;
  const describe = (row: PairRow) =>
    `${row.label}: ${aLabel} ${row.a === null ? "none" : format(row.a)}, ${bLabel} ${row.b === null ? "none" : format(row.b)}` +
    (row.a !== null && row.b !== null ? `, change ${formatDifference(row.b - row.a)}` : "");

  return (
    <figure className="lab-chart" ref={measure}>
      <figcaption className="lab-chart-head">
        <span className="lab-chart-title">{title}</span>
        <span className="lab-key" aria-hidden="true">
          <svg width="12" height="12" viewBox="0 0 12 12">
            <circle cx="6" cy="6" r="4" className="pair-a" />
          </svg>
          {aLabel}
          <svg width="12" height="12" viewBox="0 0 12 12">
            <circle cx="6" cy="6" r="4.5" className="pair-b" />
          </svg>
          {bLabel}
        </span>
      </figcaption>
      <svg
        className="pair-chart"
        width={chartWidth}
        height={height}
        viewBox={`0 0 ${chartWidth} ${height}`}
        role="img"
        aria-label={`${title}. ${rows.map(describe).join(". ")}.`}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="grid" x1={x(tick)} x2={x(tick)} y1={TOP - 8} y2={height - BOTTOM + 4} />
            <text className="tick" x={x(tick)} y={height - 8} textAnchor="middle">
              {format(tick)}
            </text>
          </g>
        ))}
        <text className="tick" x={chartWidth - RIGHT + 12} y={TOP - 12}>
          {bLabel} − {aLabel}
        </text>
        {rows.map(({ label, a, b }, index) => {
          const y = TOP + index * ROW + ROW / 2;
          return (
            <g key={label} className="pair-row">
              <title>{describe({ label, a, b })}</title>
              <rect className="hit" x={0} y={y - ROW / 2} width={chartWidth} height={ROW} />
              <text className="row-label" x={LEFT - 14} y={y + 4} textAnchor="end">
                {label}
              </text>
              {a !== null && b !== null && <line className="pair-line" x1={x(a)} x2={x(b)} y1={y} y2={y} />}
              {a !== null && <circle className="pair-a" cx={x(a)} cy={y} r={5} />}
              {b !== null && <circle className="pair-b" cx={x(b)} cy={y} r={5.5} />}
              <text className="row-value" x={chartWidth - RIGHT + 12} y={y + 4}>
                {a !== null && b !== null ? formatDifference(b - a) : "–"}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
