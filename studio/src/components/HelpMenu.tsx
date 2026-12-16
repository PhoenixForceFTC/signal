import { useEffect, useRef } from "react";

interface Props {
  /** Whether Learn has been finished before, so the entry offers a replay. */
  learned: boolean;
  onLearn: () => void;
  onKeys: () => void;
  onHardware: () => void;
}

/**
 * Help, in the masthead: Learn SIGNAL, keyboard shortcuts, hardware support and, set apart as research,
 * SIGNAL Lab. Lab lives here rather than beside the editor so that beginners are never
 * pointed at it, but anyone looking for it finds it in one place.
 */
export function HelpMenu({ learned, onLearn, onKeys, onHardware }: Props) {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (event: Event) => {
      const details = menu.current;
      if (!details?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        event.preventDefault();
        details.open = false;
        details.querySelector("summary")?.focus();
      } else if (!details.contains(event.target as Node)) {
        details.open = false;
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  /** Runs a menu action and folds the menu away first. */
  function run(action: () => void) {
    if (menu.current) {
      menu.current.open = false;
      // Focus the Help button first, so a dialog opened from the menu hands focus back to it.
      menu.current.querySelector("summary")?.focus();
    }
    action();
  }

  return (
    <details className="menu help-menu" ref={menu}>
      <summary aria-label="Help">Help</summary>
      <div className="menu-panel">
        <button type="button" className="help-learn" onClick={() => run(onLearn)}>
          <span>Learn SIGNAL</span>
          <span className={learned ? "legend" : "duration"}>{learned ? "✓ Again" : "90 s"}</span>
        </button>
        <button type="button" onClick={() => run(onKeys)}>
          <span>Keyboard shortcuts</span>
          <span className="legend">?</span>
        </button>
        <button type="button" onClick={() => run(onHardware)}>
          <span>Hardware support</span>
        </button>
        <p className="menu-heading legend">Research</p>
        <a className="menu-link" href="../lab.html">
          <span>SIGNAL Lab</span>
          <span className="tag">Experimental</span>
        </a>
      </div>
    </details>
  );
}
