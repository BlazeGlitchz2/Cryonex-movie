import { useEffect } from "react";
import { useSiteStyle } from "./siteStyleContext";
import { playCrossbarTone, useCrossbarKeyTones } from "../../services/crossbarSounds";

export function CrossbarAudio() {
  const style = useSiteStyle();
  const enabled = useCrossbarKeyTones();
  useEffect(() => {
    if (style !== "crossbar" || !enabled) return;
    // Selectors intentionally exclude form fields, artwork, hover, and theater.
    const menu = ".bar-home :is([role=tab], [data-bar-row], .bar-details, .bar-utilities a), .cr-ledger[data-catalogue-flow=crossbar] button";
    const selected = (e: Event) => e.target instanceof Element && e.target.closest(menu);
    function click(e: MouseEvent) {
      if (e.isTrusted && e.button === 0 && selected(e)) playCrossbarTone("select");
    }
    function key(e: KeyboardEvent) {
      if (!e.isTrusted || e.altKey || e.ctrlKey || e.metaKey || !selected(e)) return;
      if (e.key.startsWith("Arrow") && e.defaultPrevented) playCrossbarTone("step");
      if (e.key === "Escape" && e.defaultPrevented) playCrossbarTone("back");
    }
    document.addEventListener("click", click);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("click", click);
      document.removeEventListener("keydown", key);
    };
  }, [enabled, style]);
  return null;
}
