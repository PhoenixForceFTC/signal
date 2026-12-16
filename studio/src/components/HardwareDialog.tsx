import type { Ref } from "react";
import { PREVIEW_SUPPORT, ROBOT_SUPPORT, type SupportRow } from "../preview/support";
import { EvidenceTag } from "./Brand";
import { ControllerHelp } from "./ControllerHelp";

/**
 * Hardware support: where SIGNAL works and how far each part has been checked. Honest by
 * construction: the evidence column comes from preview/support.ts and nothing is marked
 * physically verified until it has been felt.
 */
export function HardwareDialog({ dialogRef }: { dialogRef: Ref<HTMLDialogElement> }) {
  return (
    <dialog className="keys-dialog support-dialog" ref={dialogRef} aria-labelledby="support-title">
      <div className="keys-head">
        <h2 id="support-title" className="legend legend-ink">
          Hardware support
        </h2>
        <form method="dialog">
          <button type="submit" className="small">
            Close
          </button>
        </form>
      </div>
      <p className="note">
        Nothing has been felt on a physical controller or robot yet. Each row says how far it has been checked.
      </p>
      <details className="support-connect">
        <summary className="legend legend-ink">How do I connect a controller?</summary>
        <ControllerHelp level={3} />
      </details>
      <SupportTable caption="Previewing in Studio" rows={PREVIEW_SUPPORT} />
      <SupportTable caption="On the robot" rows={ROBOT_SUPPORT} />
      <p className="support-key" aria-hidden="true">
        <EvidenceTag evidence="not-tested" /> <EvidenceTag evidence="simulated" /> <EvidenceTag evidence="software" />{" "}
        <EvidenceTag evidence="physical" />
      </p>
    </dialog>
  );
}

function SupportTable({ caption, rows }: { caption: string; rows: readonly SupportRow[] }) {
  return (
    <table className="support-table">
      <caption>{caption}</caption>
      <tbody>
        {rows.map((row) => (
          <tr key={row.name}>
            <th scope="row">{row.name}</th>
            <td>
              {row.works}
              <span className="support-limits">{row.limits}</span>
            </td>
            <td>
              <EvidenceTag evidence={row.evidence} />
              <span className="support-limits">{row.evidenceNote}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
