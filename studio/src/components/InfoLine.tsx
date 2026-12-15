import { useEffect, useState } from "react";

const DEFAULT_HINT = "Choose a pattern, shape it, play it to feel it, then copy the Java.";

/**
 * One line at the foot of the screen. It says what the control under the pointer or focus
 * does, from its data-hint, and shows Studio's latest message in its place when there is one.
 */
export function InfoLine({ message, onKeys }: { message: string; onKeys: () => void }) {
  const [hint, setHint] = useState("");

  useEffect(() => {
    const read = (event: Event) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-hint]") : null;
      setHint(target?.dataset.hint ?? "");
    };
    document.addEventListener("pointerover", read);
    document.addEventListener("focusin", read);
    return () => {
      document.removeEventListener("pointerover", read);
      document.removeEventListener("focusin", read);
    };
  }, []);

  return (
    <footer className="info-line">
      <p className="info-status" role="status">
        {message}
      </p>
      {!message && (
        <p className="info-hint" aria-hidden="true">
          {hint || DEFAULT_HINT}
        </p>
      )}
      <button type="button" className="link keys-link" aria-keyshortcuts="Shift+?" onClick={onKeys}>
        Keyboard shortcuts <kbd>?</kbd>
      </button>
    </footer>
  );
}
