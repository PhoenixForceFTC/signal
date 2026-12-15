import type { ChannelState } from "./channels";

/**
 * The lightweight view: the controller from above, drawn in SVG. Used when WebGL is not
 * available, when 3D is turned off or too slow, while the 3D view loads, and in Learn's intro.
 * The shape of the gamepads FTC allows (shoulders, a touchpad, two grips angled outward) with
 * no brand marks: plain rings for the face buttons. Each grip's zone fills with its own motor's
 * strength; while playing, rings spread from it in that motor's rhythm.
 */

// One outline, left half mirrored: shoulders, then each grip as a lobe angled outward.
const BODY =
  "M180 38 L102 38 C78 38 58 48 52 68 C44 96 40 132 46 162 C51 186 68 200 88 196 C108 192 124 166 136 142 " +
  "C146 126 162 122 180 122 C198 122 214 126 224 142 C236 166 252 192 272 196 C292 200 309 186 314 162 " +
  "C320 132 316 96 308 68 C302 48 282 38 258 38 Z";

const ZONE_R = 22;

export function Controller2D({ state, reducedMotion }: { state: ChannelState; reducedMotion: boolean }) {
  const zones = [
    { key: "motor1", label: "M1", cx: 84, cy: 164, labelX: 22, anchor: "start" as const, power: state.motor1 },
    { key: "motor2", label: "M2", cx: 276, cy: 164, labelX: 338, anchor: "end" as const, power: state.motor2 },
  ];
  return (
    <svg className="controller-2d" viewBox="0 0 360 210" role="img" aria-label="Controller seen from above, a simulation">
      <path className="controller-2d-body" d={BODY} />
      <g className="controller-2d-details" aria-hidden="true">
        {/* Touchpad, sticks, d-pad and four face buttons: enough to read as the controller. */}
        <rect className="c2d-line" x="138" y="46" width="84" height="44" />
        <circle className="c2d-line" cx="150" cy="104" r="13" />
        <circle className="c2d-solid" cx="150" cy="104" r="6" />
        <circle className="c2d-line" cx="210" cy="104" r="13" />
        <circle className="c2d-solid" cx="210" cy="104" r="6" />
        <rect className="c2d-solid" x="80" y="75" width="26" height="8" />
        <rect className="c2d-solid" x="89" y="66" width="8" height="26" />
        <circle className="c2d-line" cx="268" cy="66" r="5" />
        <circle className="c2d-line" cx="268" cy="92" r="5" />
        <circle className="c2d-line" cx="255" cy="79" r="5" />
        <circle className="c2d-line" cx="281" cy="79" r="5" />
      </g>
      {zones.map(({ key, label, cx, cy, labelX, anchor, power }) => (
        <g key={key} className="grip-zone" data-motor={key} data-playing={state.playing || undefined}>
          {state.playing && power > 0 && !reducedMotion && (
            // Keyed by step, so each pulse's rings start at its onset.
            <g key={state.index} className="grip-rings" style={{ opacity: power }}>
              <circle cx={cx} cy={cy} r={ZONE_R} />
              <circle cx={cx} cy={cy} r={ZONE_R} />
            </g>
          )}
          <circle className="grip-fill" cx={cx} cy={cy} r={ZONE_R} style={{ opacity: Math.max(power, 0) }} />
          <circle className="grip-outline" cx={cx} cy={cy} r={ZONE_R} />
          <text className="grip-label" x={labelX} y={cy + 4} textAnchor={anchor} aria-hidden="true">
            {label}
          </text>
        </g>
      ))}
    </svg>
  );
}
