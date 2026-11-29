import { useEffect, useRef } from "react";

const isMac =
  typeof navigator !== "undefined" && navigator.userAgent.includes("Mac");

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * Registers a global keydown shortcut. Supports "mod+k" (metaKey on mac,
 * ctrlKey elsewhere) and plain keys like "k" or "Escape". Plain keys are
 * ignored while typing in inputs and textareas; mod combos are not.
 */
export function useKeyboardShortcut(key: string, handler: () => void): void {
  // Latest-ref so a new closure every render does not rebind the listener.
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    const modCombo = key.startsWith("mod+");
    const plainKey = modCombo ? key.slice("mod+".length) : key;

    const onKeyDown = (event: KeyboardEvent) => {
      if (modCombo) {
        const modPressed = isMac ? event.metaKey : event.ctrlKey;
        if (!modPressed || event.key.toLowerCase() !== plainKey.toLowerCase()) {
          return;
        }
        event.preventDefault();
      } else {
        if (isTextEntry(event.target) || event.key !== plainKey) {
          return;
        }
      }
      handlerRef.current();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [key]);
}

/**
 * Triggers handler when a plain key is tapped twice within `windowMs`.
 * Ignores held auto-repeat, modifier combos, and text entry elements.
 */
export function useDoubleKeyShortcut(
  key: string,
  handler: () => void,
  windowMs = 450,
): void {
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    const targetKey = key.toLowerCase();
    let lastTapAt = 0;

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        isTextEntry(event.target)
      ) {
        lastTapAt = 0;
        return;
      }

      if (event.key.toLowerCase() !== targetKey) {
        lastTapAt = 0;
        return;
      }

      const now = Date.now();
      if (lastTapAt > 0 && now - lastTapAt <= windowMs) {
        lastTapAt = 0;
        event.preventDefault();
        handlerRef.current();
      } else {
        lastTapAt = now;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [key, windowMs]);
}
