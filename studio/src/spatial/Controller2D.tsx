import type { ChannelState } from "./channels";

/**
 * The lightweight view: the controller from above, drawn in SVG. Used when WebGL is not
 * available, when 3D is turned off or too slow, while the 3D view loads, and in Learn's intro.
 * Traced from the 3D model's front view and coloured the same way: paper grips and touchpad,
 * an ink middle that runs down the inside of each grip. No brand marks: plain buttons and a
 * plain centre button. The lower half of each grip fills with its own motor's strength, as the
 * 3D grips warm; while playing, rings spread from it in that motor's rhythm.
 */

// The left half. The right half is the same shapes mirrored about x = 180.
const GRIP =
  "M105 14.4 C111 14.4 114.6 16.4 116.4 21 L123.6 54 C125.4 62 124.6 68.6 120 76.9 C108 92 96 106 89 122 " +
  "C82 136 70 166 60.5 194 C58.5 199.5 55 202.4 50 202.4 C44 202.4 37 200.5 34 195 C31 189 30.2 178 30.3 160 " +
  "C30.4 128 34 100 41 76 C46 58 53 40 61.6 22.9 C75 19 92 15 105 14.4 Z";
// The grip below CUT_Y, cut from GRIP exactly: the part a motor fills.
const ZONE =
  "M79.4 143.6 C73.3 158.3 66.4 176.5 60.5 194 C58.5 199.5 55 202.4 50 202.4 C44 202.4 37 200.5 34 195 " +
  "C31 189 30.2 178 30.3 160 C30.3 154.4 30.4 148.9 30.7 143.6 Z";
const CUT_Y = 143.6;
const BUMPER = "M64.5 21.5 C65 16.5 72 12 84 9.4 C93 7.8 101 8.2 105.5 9.6 C107 10.4 107.4 12.6 106.6 14.6 Z";
// The ink middle: exact where it shows (between the grips, and down each grip's inside to the
// foot); its edges under the grips and the touchpad are rough, since they are covered.
const MIDDLE =
  "M180 135.1 L145 135.1 C136 135.1 128 134.6 120 134.5 C111 134.5 104.5 138 100.5 143.5 C96 150 88 170 80 188 " +
  "C75 197 71 202.4 66 202.8 C60 203.2 55 202.8 52 202.4 L60 150 L100 70 L116 19 L244 19 L260 70 L300 150 " +
  "L308 202.4 C305 202.8 300 203.2 294 202.8 C289 202.4 285 197 280 188 C272 170 264 150 259.5 143.5 " +
  "C255.5 138 249 134.5 240 134.5 C232 134.6 224 135.1 215 135.1 Z";
const TOUCHPAD =
  "M180 9.8 C205 9.8 226 10.8 233 12 C237.5 12.8 240 14.6 239.8 18.5 L232 60.5 C230.4 67 226 73.4 214 74.4 " +
  "L146 74.4 C134 73.4 129.6 67 128 60.5 L120.2 18.5 C120 14.6 122.5 12.8 127 12 C134 10.8 155 9.8 180 9.8 Z";
// One d-pad arm, pointing up from the d-pad's centre; the others are it turned.
const DPAD_ARM = "M-8 -25 L8 -25 L8 -11.5 L0 -4.5 L-8 -11.5 Z";
const DPAD = { x: 86.5, y: 64 };
const FACE = [
  [273.5, 42],
  [251.5, 64],
  [295.5, 64],
  [273.5, 86],
] as const;
const STICKS = [132, 228] as const;
const STICK_Y = 105.5;
const GRILLE = [
  ...[169, 174.5, 180, 185.5, 191].map((x) => [x, 84.5] as const),
  ...[171.75, 177.25, 182.75, 188.25].map((x) => [x, 89.5] as const),
];
const MIRROR = "matrix(-1 0 0 1 360 0)";

// Grown 2.1 times by CSS, the rings just reach the drawing's left and bottom edges.
const RING_CENTRE = { x: 52, y: 168 };
const RING_R = 20;
const LABEL_Y = 178;

export function Controller2D({ state, reducedMotion }: { state: ChannelState; reducedMotion: boolean }) {
  const sides = [
    { key: "motor1", label: "M1", mirror: undefined, labelX: 25, anchor: "end" as const, power: state.motor1 },
    { key: "motor2", label: "M2", mirror: MIRROR, labelX: 335, anchor: "start" as const, power: state.motor2 },
  ];
  return (
    <svg className="controller-2d" viewBox="0 0 360 210" role="img" aria-label="Controller seen from above, a simulation">
      {/* Rings spread from under each grip, behind the controller, as the 3D view's do across the floor. */}
      {sides.map(({ key, mirror, power }) =>
        state.playing && power > 0 && !reducedMotion ? (
          // Keyed by step, so each pulse's rings start at its onset.
          <g key={`${key} ${state.index}`} className="grip-rings" data-motor={key} transform={mirror} style={{ opacity: power }}>
            <circle cx={RING_CENTRE.x} cy={RING_CENTRE.y} r={RING_R} />
            <circle cx={RING_CENTRE.x} cy={RING_CENTRE.y} r={RING_R} />
          </g>
        ) : null,
      )}
      <g aria-hidden="true">
        <path className="c2d-paper" d={BUMPER} />
        <path className="c2d-paper" d={BUMPER} transform={MIRROR} />
        <path className="c2d-ink" d={MIDDLE} />
      </g>
      {sides.map(({ key, label, mirror, labelX, anchor, power }) => (
        <g key={key} className="grip-zone" data-motor={key} data-playing={state.playing || undefined}>
          <g transform={mirror}>
            <path className="c2d-paper" d={GRIP} />
            <path className="grip-fill" d={ZONE} style={{ opacity: Math.max(power, 0) }} />
            <line className="grip-outline" x1="31" x2="79" y1={CUT_Y} y2={CUT_Y} />
          </g>
          <text className="grip-label" x={labelX} y={LABEL_Y} textAnchor={anchor} aria-hidden="true">
            {label}
          </text>
        </g>
      ))}
      <g aria-hidden="true">
        <path className="c2d-paper" d={TOUCHPAD} />
        {/* Create and options: small pills along the touchpad's edges. */}
        <rect className="c2d-solid" x="108" y="24" width="4.5" height="15" rx="2.25" transform="rotate(-10.5 110.25 31.5)" />
        <rect className="c2d-solid" x="247.5" y="24" width="4.5" height="15" rx="2.25" transform="rotate(10.5 249.75 31.5)" />
        {[0, 90, 180, 270].map((turn) => (
          <path key={turn} className="c2d-solid" d={DPAD_ARM} transform={`translate(${DPAD.x} ${DPAD.y}) rotate(${turn})`} />
        ))}
        {FACE.map(([x, y]) => (
          <circle key={`${x} ${y}`} className="c2d-solid" cx={x} cy={y} r="9" />
        ))}
        {STICKS.map((x) => (
          <g key={x}>
            <circle className="c2d-stick" cx={x} cy={STICK_Y} r="19" />
            <circle className="c2d-stick" cx={x} cy={STICK_Y} r="12" />
          </g>
        ))}
        {GRILLE.map(([x, y]) => (
          <circle key={`${x} ${y}`} className="c2d-mark" cx={x} cy={y} r="1.3" />
        ))}
        <circle className="c2d-stick" cx="180" cy="102.5" r="7.5" />
        <rect className="c2d-mark" x="173" y="119.6" width="14" height="3.5" rx="1.75" />
      </g>
    </svg>
  );
}
