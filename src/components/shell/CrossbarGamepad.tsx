import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useSiteStyle } from "./siteStyleContext";
import { playCrossbarTone } from "../../services/crossbarSounds";
import { useUIStore } from "../../store/useUIStore";
import { useProfileStore } from "../../store/useProfileStore";

const menuControl = ".bar-home :is([role=tab], [data-bar-row])";
const initialTab = ".bar-home [role=tab][aria-selected=true]";
type MenuKey = "ArrowDown" | "ArrowUp" | "ArrowLeft" | "ArrowRight" | "Enter" | "Escape";

function readCommand(pad: Gamepad | undefined): MenuKey | undefined {
  if (!pad) return;
  const x = pad.axes[0] ?? 0;
  const y = pad.axes[1] ?? 0;
  if (pad.buttons[1]?.pressed) return "Escape";
  if (pad.buttons[0]?.pressed) return "Enter";
  if (pad.buttons[12]?.pressed) return "ArrowUp";
  if (pad.buttons[13]?.pressed) return "ArrowDown";
  if (pad.buttons[14]?.pressed) return "ArrowLeft";
  if (pad.buttons[15]?.pressed) return "ArrowRight";
  if (Math.abs(x) > .67 && Math.abs(x) > Math.abs(y)) return x < 0 ? "ArrowLeft" : "ArrowRight";
  if (Math.abs(y) > .67) return y < 0 ? "ArrowUp" : "ArrowDown";
}

export function CrossbarGamepad() {
  const style = useSiteStyle();
  const { pathname } = useLocation();
  useEffect(() => {
    if (style !== "crossbar" || pathname !== "/" || typeof navigator.getGamepads !== "function") return;
    let raf = 0;
    let last: MenuKey | undefined;
    let nextRepeat = 0;
    let retry = true;
    function tick(t: number) {
      raf = 0;
      if (document.hidden) return;
      const pad = Array.from(navigator.getGamepads()).find(p=>p?.connected && p.mapping === "standard");
      if (!pad) return;
      raf = requestAnimationFrame(tick);
      const cmd = readCommand(pad);
      const ui = useUIStore.getState();
      const { pickerOpen, manageOpen } = useProfileStore.getState();
      const active = document.activeElement;
      const overlay = pickerOpen || manageOpen || ui.commandOpen || ui.detail || ui.sourcesOpen;
      const editing = active?.matches("input, textarea, select, [contenteditable=true]") ?? false;
      const leavingSearch = cmd === "Escape" && editing && !!active?.closest(".bar-search");
      const blocking = overlay || (editing && !leavingSearch);
      if (!cmd) {
        retry = true;
        last = undefined;
        return;
      }
      if (blocking || (!retry && !leavingSearch)) {
        retry = false;
        return;
      }
      const repeat = cmd === last;
      if (repeat && (!cmd.startsWith("Arrow") || t < nextRepeat)) return;
      last = cmd;
      nextRepeat = t + (repeat ? 115 : 340);
      if (leavingSearch) {
        document.querySelector<HTMLElement>(initialTab)?.focus({ preventScroll: true });
        playCrossbarTone("back");
        return;
      }
      let target = active instanceof HTMLElement && active.matches(menuControl) ? active : null;
      if (!target) {
        target = document.querySelector<HTMLElement>(initialTab);
        if (!target) return;
        target.focus({ preventScroll: true });
      }
      if (cmd === "Enter") {
        playCrossbarTone("select");
        target.click();
      } else {
        const handled = !target.dispatchEvent(new KeyboardEvent("keydown", {
          key: cmd, bubbles: true, cancelable: true,
        }));
        if (handled) playCrossbarTone(cmd === "Escape" ? "back" : "step");
      }
    }
    function start() {
      if (!raf && !document.hidden) raf = requestAnimationFrame(tick);
    }
    // Browsers expose controllers after their first button gesture. No background polling.
    window.addEventListener("gamepadconnected", start);
    document.addEventListener("visibilitychange", start);
    start();
    return () => {
      window.removeEventListener("gamepadconnected", start);
      document.removeEventListener("visibilitychange", start);
      cancelAnimationFrame(raf);
    };
  }, [pathname, style]);
  return null;
}
