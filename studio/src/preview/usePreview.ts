import { useEffect, useState, useSyncExternalStore } from "react";
import type { Pattern } from "../domain/pattern";
import {
  createBrowserEngine,
  loadOutputChoice,
  readCapabilities,
  readTouchPrimary,
  saveOutputChoice,
  subscribeToHardware,
  userActivated,
} from "./browser";
import { resolveOutput } from "./capabilities";
import { stopWhenPageInactive } from "./engine";
import type { OutputChoice } from "./types";

/** Connects the preview engine to React: state, detected outputs, and the user's choice. */
export function usePreview() {
  const [engine] = useState(createBrowserEngine);
  const state = useSyncExternalStore(engine.subscribe, engine.getState);
  const capabilities = useSyncExternalStore(subscribeToHardware, readCapabilities);
  const touchPrimary = useSyncExternalStore(subscribeToHardware, readTouchPrimary);
  const [choice, setChoice] = useState(loadOutputChoice);
  const target = resolveOutput(choice, capabilities, touchPrimary);

  useEffect(() => {
    const undo = stopWhenPageInactive(engine.stop, document, window);
    return () => {
      undo();
      engine.stop();
    };
  }, [engine]);

  return {
    state,
    capabilities,
    choice,
    /** Where Play will go now. */
    target,
    /** Where Auto would go now, for the selector's label. */
    autoTarget: resolveOutput("auto", capabilities, touchPrimary),
    choose(next: OutputChoice) {
      engine.reset();
      setChoice(next);
      saveOutputChoice(next);
    },
    play: (pattern: Pattern) => engine.play(pattern, target, userActivated()),
    stop: engine.stop,
    confirmFelt: engine.confirmFelt,
  };
}
