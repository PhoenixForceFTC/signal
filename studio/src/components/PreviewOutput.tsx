import { OUTPUT_INFO, OUTPUT_ORDER } from "../preview/capabilities";
import { feltKey, type PreviewState } from "../preview/engine";
import {
  PHYSICAL_OUTPUTS,
  type Capabilities,
  type Capability,
  type Delivery,
  type OutputChoice,
  type Target,
} from "../preview/types";

interface Props {
  capabilities: Capabilities;
  choice: OutputChoice;
  /** Where Play goes now. */
  target: Target;
  /** Where Auto would go now. */
  autoTarget: Target;
  state: PreviewState;
  onChoose: (choice: OutputChoice) => void;
  onFelt: (felt: boolean) => void;
}

const DELIVERY_TEXT: Record<Delivery, string> = {
  idle: "Not played yet",
  requested: "Requested",
  accepted: "Browser accepted",
  rejected: "Refused",
  lost: "Disconnected",
};

const HARDWARE_TEXT: Record<Capability["hardware"], string> = {
  found: "Found",
  "not-found": "None found",
  "no-rumble": "No rumble",
  unknown: "Cannot be detected",
};

/**
 * The preview output selector and what is known about the chosen output.
 * Four facts stay separate: the browser API, the hardware, what the browser said about
 * playback, and whether the user felt it. Only the user can confirm the last one.
 */
export function PreviewOutput({ capabilities, choice, target, autoTarget, state, onChoose, onFelt }: Props) {
  // While playing: what is playing. Otherwise: what the user picked, even if Play would fall back.
  const output = state.playing && state.target ? state.target.output : choice === "auto" ? target.output : choice;
  const capability = capabilities[output];
  const shown = { output, device: state.playing && state.target ? state.target.device : capability.device };
  const physical = PHYSICAL_OUTPUTS.includes(output);
  const played = state.target?.output === output && state.target.device === shown.device;
  const delivery = played ? state.delivery : "idle";
  const felt = state.felt[feltKey(shown)];
  const askFelt =
    !state.playing && played && physical && felt === undefined && (delivery === "accepted" || delivery === "requested");
  const fallback = !state.playing && target.output !== output;
  const note = state.note || (fallback ? `${capability.status} Play uses the screen only.` : "");
  const live = state.playing && delivery === "accepted";

  return (
    <div className="preview-output">
      <label className="output-select" data-hint="Where Play sends the pattern. Auto picks a controller, then phone vibration, then the screen.">
        <span className="legend">On</span>
        <select value={choice} onChange={(event) => onChoose(event.target.value as OutputChoice)}>
          {OUTPUT_ORDER.map((option) => (
            <option key={option} value={option}>
              {option === "auto"
                ? `Auto · ${OUTPUT_INFO[autoTarget.output].label}`
                : `${OUTPUT_INFO[option].label}${availability(capabilities[option])}`}
            </option>
          ))}
        </select>
      </label>

      <div className="output-status" aria-live="polite">
        {askFelt ? (
          <p className="felt-question">
            Did you feel it?{" "}
            <button type="button" className="small" onClick={() => onFelt(true)}>
              Yes
            </button>{" "}
            <button type="button" className="small" onClick={() => onFelt(false)}>
              No
            </button>
          </p>
        ) : note ? (
          <p className="output-note">{note}</p>
        ) : felt === false && !state.playing ? (
          <p className="note">
            {output === "controller"
              ? "Check the controller's cable or pairing, and that the browser window is in front."
              : "Check that vibration is on in the phone's settings and that silent mode allows it."}
          </p>
        ) : (
          <p className="note">
            {output === "vibration" && capability.usable && delivery === "idle" ? capability.status : OUTPUT_INFO[output].limits}
          </p>
        )}
      </div>

      {output !== "screen" && (
        <details className="evidence-details">
          <summary className="legend" data-hint="What the browser has reported. Only you can say whether you felt it.">
            Evidence
          </summary>
          <dl className="evidence">
            <div>
              <dt>API</dt>
              <dd>{capability.api ? "Supported" : "Not supported"}</dd>
            </div>
            <div>
              <dt>Hardware</dt>
              <dd>{capability.hardware === "found" && capability.device ? capability.device : HARDWARE_TEXT[capability.hardware]}</dd>
            </div>
            <div data-live={live || undefined}>
              <dt>Playback</dt>
              <dd>{DELIVERY_TEXT[delivery]}</dd>
            </div>
            {physical && (
              <div>
                <dt>Felt</dt>
                <dd>{felt === undefined ? "Not confirmed" : felt ? "Yes, you confirmed" : "No, you said"}</dd>
              </div>
            )}
          </dl>
        </details>
      )}
    </div>
  );
}

/** A short note after an output's name in the selector. */
function availability(capability: Capability): string {
  if (!capability.api) return " · not supported";
  if (capability.output === "controller") {
    return capability.usable ? ` · ${capability.device}` : ` · ${HARDWARE_TEXT[capability.hardware].toLowerCase()}`;
  }
  return "";
}
