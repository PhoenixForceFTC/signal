import type { ControllerStatus } from "../controller";

interface Props {
  status: ControllerStatus;
  /** The controller's name as the browser reports it, or "". */
  name: string;
  playing: boolean;
  /** True only while the browser is actually sending rumble to a controller. */
  onController: boolean;
}

/**
 * Two outputs, reported separately so a screen preview is never mistaken for a felt one.
 * Every word here comes from what the browser reports. Nothing is assumed.
 */
export function PreviewStatus({ status, name, playing, onController }: Props) {
  const controller = name || "Controller";
  const detail: Record<ControllerStatus, string> = {
    unsupported: "This browser cannot rumble controllers. Chromium browsers such as Chrome and Edge support it.",
    none: "None found. Connect one and press any button on it.",
    "no-rumble": `${controller} has no rumble this browser can use.`,
    ready: onController ? `Rumbling ${controller}` : `${controller}, will rumble with Play`,
  };

  return (
    <dl className="outputs" aria-live="polite">
      <div data-state={playing ? "live" : "on"}>
        <dt>Screen</dt>
        <dd>{playing ? "Playing" : "Preview ready"}</dd>
      </div>
      <div data-state={onController ? "live" : status === "ready" ? "on" : "off"}>
        <dt>Controller</dt>
        <dd>{detail[status]}</dd>
      </div>
    </dl>
  );
}
