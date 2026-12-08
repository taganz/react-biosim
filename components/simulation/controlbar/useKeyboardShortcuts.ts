"use client";

import { useEffect, useRef } from "react";
import { useAtomValue } from "jotai";
import { worldControllerAtom } from "../store";

// keys typed in these go to them: a space in a field, Space or Enter on a button or a tab
const OWN_KEYS = "input, textarea, select, button, a, summary, [contenteditable], [role=tab], [role=button]";

function isTyping(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(OWN_KEYS) !== null;
}

/**
 * Space plays or pauses the simulation and R restarts it (asking first in a long run, like the
 * Restart button). They do nothing while a field or a button has the focus, or with Ctrl, Alt or Cmd.
 */
export default function useKeyboardShortcuts(restart: () => void) {
  const worldController = useAtomValue(worldControllerAtom);
  // the latest restart, without adding and removing the listener at every render
  const restartRef = useRef(restart);
  useEffect(() => {
    restartRef.current = restart;
  });

  useEffect(() => {
    if (!worldController) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat || isTyping(event.target)) return;
      if (event.code === "Space") {
        event.preventDefault();
        if (worldController.isPaused) worldController.resume();
        else worldController.pause();
      } else if (event.key === "r" || event.key === "R") {
        event.preventDefault();
        restartRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [worldController]);
}
