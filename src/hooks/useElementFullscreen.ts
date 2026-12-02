import { useCallback, useEffect, useState } from "react";
import type { RefObject } from "react";

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
  webkitRequestFullScreen?: () => Promise<void> | void;
};

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitCancelFullScreen?: () => Promise<void> | void;
};

export interface ElementFullscreenControls {
  isFullscreen: boolean;
  supported: boolean;
  toggleFullscreen: () => void;
}

function currentFullscreenElement(): Element | null {
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function fullscreenApiAvailable(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  const doc = document as FullscreenDocument;
  // fullscreenEnabled is false on iPhone and in frames without the policy,
  // where webkitFullscreenEnabled still lies about video-only fullscreen
  const enabled =
    typeof doc.fullscreenEnabled === "boolean"
      ? doc.fullscreenEnabled
      : doc.webkitFullscreenEnabled === true;
  if (!enabled) {
    return false;
  }
  const proto = Element.prototype as FullscreenElement;
  return (
    typeof proto.requestFullscreen === "function" ||
    typeof proto.webkitRequestFullscreen === "function" ||
    typeof proto.webkitRequestFullScreen === "function"
  );
}

function runFullscreenCall(call: () => Promise<void> | void): void {
  try {
    void Promise.resolve(call()).catch(() => {
      // the browser can refuse without a user gesture; stay in the page
    });
  } catch {
    // a refused request must never break the theater
  }
}

function requestFullscreen(element: HTMLElement): void {
  const el = element as FullscreenElement;
  const request =
    el.requestFullscreen ??
    el.webkitRequestFullscreen ??
    el.webkitRequestFullScreen;
  if (typeof request !== "function") {
    return;
  }
  runFullscreenCall(() => request.call(el));
}

function exitFullscreen(): void {
  const doc = document as FullscreenDocument;
  const exit =
    doc.exitFullscreen ??
    doc.webkitExitFullscreen ??
    doc.webkitCancelFullScreen;
  if (typeof exit !== "function") {
    return;
  }
  runFullscreenCall(() => exit.call(doc));
}

export function useElementFullscreen<T extends HTMLElement>(
  targetRef: RefObject<T | null>,
): ElementFullscreenControls {
  const [supported, setSupported] = useState(fullscreenApiAvailable);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => {
      setSupported(fullscreenApiAvailable());
      const target = targetRef.current;
      setIsFullscreen(
        Boolean(target && currentFullscreenElement() === target),
      );
    };
    sync();
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, [targetRef]);

  const toggleFullscreen = useCallback(() => {
    const target = targetRef.current;
    if (!target) {
      return;
    }
    if (currentFullscreenElement() === target) {
      exitFullscreen();
    } else {
      requestFullscreen(target);
    }
  }, [targetRef]);

  return { isFullscreen, supported, toggleFullscreen };
}
