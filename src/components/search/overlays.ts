import { useLayoutEffect, type KeyboardEvent, type RefObject } from "react";
import { create } from "zustand";
import type { MediaType } from "../../types/media";

// A one-hop return ticket, never persisted or reused between viewers.
export interface SearchReturn {
  profileId: string | null;
  raw: string;
  type: MediaType | "all";
  year: string;
  selected: string;
  scroll: number;
}
export const useSearchReturn = create<{ ticket: SearchReturn | null }>(() => ({ ticket: null }));

// Both overlays use synchronous unmounts. Return the lock before opening the
// next one, rather than racing its focus with a delayed exit animation.
export function useOverlayFocus(initial: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const trigger = document.activeElement;
    const canvas = document.getElementById("canvas-scroll");
    const overflow = canvas?.style.overflow ?? "";
    const y = canvas?.scrollTop ?? 0;
    const url = location.href;
    if (canvas) canvas.style.overflow = "hidden";
    initial.current?.focus({ preventScroll: true });
    return () => {
      if (canvas) canvas.style.overflow = overflow;
      if (location.href !== url) return;
      if (canvas) canvas.scrollTop = y;
      if (trigger instanceof HTMLElement && trigger.isConnected) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [initial]);
}

export function containTab(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "Tab" || event.defaultPrevented) return;
  const stops = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
    "button, input, textarea, select, summary, iframe, [href], [tabindex='0']",
  )).filter((node) => node.tabIndex >= 0 && !node.matches(":disabled") && !node.closest("[inert]") && node.getClientRects().length);
  if (!stops.length) return;
  const current = stops.findIndex((el) => document.activeElement === el);
  if (current < 0 || (event.shiftKey ? current === 0 : current === stops.length - 1)) {
    event.preventDefault();
    stops[event.shiftKey ? stops.length - 1 : 0]?.focus();
  }
}
