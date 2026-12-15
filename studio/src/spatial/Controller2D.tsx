import type { ChannelState } from "./channels";

/**
 * The lightweight view: the same controller from above, drawn in SVG. Used when WebGL is not
 * available, when 3D is turned off or too slow, and while the 3D view loads. Each grip's zone
 * fills with its own motor's strength; while playing, rings spread from it in that motor's rhythm.
 */
export function Controller2D({ state, reducedMotion }: { state: ChannelState; reducedMotion: boolean }) {
  const zones = [
    { key: "motor1", cx: 104, power: state.motor1 },
    { key: "motor2", cx: 256, power: state.motor2 },
  ];
  return (
    <svg className="controller-2d" viewBox="0 0 360 210" role="img" aria-label="Controller seen from above, a simulation">
      <g className="controller-2d-body">
        <rect x="52" y="34" width="256" height="92" rx="38" />
        <rect x="64" y="86" width="80" height="112" rx="40" transform="rotate(16 104 142)" />
        <rect x="216" y="86" width="80" height="112" rx="40" transform="rotate(-16 256 142)" />
      </g>
      <g className="controller-2d-details" aria-hidden="true">
        <circle cx="150" cy="96" r="15" />
        <circle cx="210" cy="96" r="15" />
        <rect x="88" y="60" width="26" height="8" />
        <rect x="97" y="51" width="8" height="26" />
        <circle cx="262" cy="52" r="6" />
        <circle cx="262" cy="76" r="6" />
        <circle cx="250" cy="64" r="6" />
        <circle cx="274" cy="64" r="6" />
      </g>
      {zones.map(({ key, cx, power }) => (
        <g key={key} className="grip-zone" data-motor={key} data-playing={state.playing || undefined}>
          {state.playing && power > 0 && !reducedMotion && (
            // Keyed by step, so each pulse's rings start at its onset.
            <g key={state.index} className="grip-rings" style={{ opacity: power }}>
              <circle cx={cx} cy="150" r="30" />
              <circle cx={cx} cy="150" r="30" />
            </g>
          )}
          <circle className="grip-fill" cx={cx} cy="150" r="30" style={{ opacity: Math.max(power, 0) }} />
          <circle className="grip-outline" cx={cx} cy="150" r="30" />
        </g>
      ))}
    </svg>
  );
}
