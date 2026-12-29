import { useEffect, useRef } from "react";
import type { SelfRating } from "./SelfRate";

/** What each key does right now; null means the action isn't available */
export interface PracticeKeys {
  enabled: boolean;
  record: (() => void) | null;
  showAnswer: (() => void) | null;
  rate: ((r: SelfRating) => void) | null;
  next: () => void;
  previous: (() => void) | null;
  /** Enter also moves on, once the word was rated */
  enterMovesOn: boolean;
}

/**
 * Keyboard shortcuts, for a computer: Space records, Enter shows the answer,
 * 1 / 2 / 3 rate yourself, the arrow that points forward (→, or ← in Hebrew) moves on, and the other one goes back.
 * The handler is read through a ref, so the listener is added once and always sees the latest render.
 */
export function usePracticeKeys(keys: PracticeKeys) {
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => {
    if (!keys.enabled || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    const el = e.target as HTMLElement;
    if (el.closest("input, textarea, select, [contenteditable], audio")) return;
    const [back, forward] = document.documentElement.dir === "rtl" ? ["ArrowRight", "ArrowLeft"] : ["ArrowLeft", "ArrowRight"];
    const { rate } = keys;
    let act: (() => void) | null = null;
    if (e.key === " ") act = keys.record;
    else if (e.key === "Enter") act = keys.showAnswer ?? (keys.enterMovesOn ? keys.next : null);
    else if (e.key === forward) act = keys.next;
    else if (e.key === back) act = keys.previous;
    else if (rate && e.key === "1") act = () => rate("miss");
    else if (rate && e.key === "2") act = () => rate("almost");
    else if (rate && e.key === "3") act = () => rate("got");
    if (!act) return;
    e.preventDefault(); // also keeps Space/Enter from clicking a button that still has focus
    act();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
