import type { Ref } from "react";

const KEYS: readonly [string, string][] = [
  ["Space", "Play or stop"],
  ["← →", "Select the previous or next step"],
  ["Home End", "Select the first or last step"],
  ["↑ ↓", "Strength up or down 5% (Shift: 1%)"],
  ["[ ]", "Duration down or up by the snap size (Shift: 1 ms)"],
  ["⌥← ⌥→", "Move the step earlier or later"],
  ["P", "Add a pulse after the step, copying the nearest pulse"],
  ["Shift P", "Add a pause after the step, copying the nearest pause"],
  ["1 2 B", "Separate motors: ↑ ↓ change motor 1, motor 2 or both"],
  ["Enter", "Type exact values for the step"],
  ["⌘/Ctrl D", "Duplicate the step"],
  ["⌫ Delete", "Delete the step"],
  ["⌘/Ctrl Z", "Undo"],
  ["⌘/Ctrl Shift Z", "Redo"],
  ["?", "Show this list"],
  ["Shift (dragging)", "No snapping: 1 ms and 1% steps"],
  ["Esc (dragging)", "Cancel the drag and put the step back"],
];

/** Every keyboard shortcut in one place, so they need not crowd the screen. */
export function KeysDialog({ dialogRef }: { dialogRef: Ref<HTMLDialogElement> }) {
  return (
    <dialog className="keys-dialog" ref={dialogRef} aria-labelledby="keys-title">
      <div className="keys-head">
        <h2 id="keys-title" className="legend legend-ink">
          Keyboard shortcuts
        </h2>
        <form method="dialog">
          <button type="submit" className="small">
            Close
          </button>
        </form>
      </div>
      <p className="note">Select a step on the timeline first: click it, or Tab to it.</p>
      <dl className="keys-list">
        {KEYS.map(([keys, action]) => (
          <div key={keys}>
            <dt>
              <kbd>{keys}</kbd>
            </dt>
            <dd>{action}</dd>
          </div>
        ))}
      </dl>
    </dialog>
  );
}
