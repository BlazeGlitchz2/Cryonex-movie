import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { FocusEvent, KeyboardEvent, MouseEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Film,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  RotateCcw,
  SkipForward,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useElementFullscreen } from "../../hooks/useElementFullscreen";
import { parsePlayerMessage } from "../../services/watchProgress";
import {
  EXPO_IN,
  EXPO_OUT,
  SPRING_SNAPPY,
  SPRING_STAGE,
} from "../../services/motion";

interface AlternateSource {
  id: string;
  name: string;
}

interface TheaterPlayerProps {
  src: string;
  frameTitle: string;
  providerName: string | null;
  alternates: AlternateSource[];
  onSelectAlternate: (id: string) => void;
  onNextServer?: () => void;
  ambientColor: string | null;
  dimmed: boolean;
  // default true: sandbox keeps popups, top-level redirects and modal ad
  // traps blocked. Per-provider opt-out for sources that refuse to play.
  sandboxed: boolean;
  reloadSignal?: number;
  // saved position for this episode and server, sent to the embed as a
  // seek request after load and carried in the URL by the caller
  resumeSeconds?: number;
  onPositionReport?: (
    positionSeconds: number,
    durationSeconds: number | null,
  ) => void;
}

const SANDBOX_FLAGS =
  "allow-scripts allow-same-origin allow-forms allow-presentation allow-orientation-lock";

// a load event is the only honest signal a cross-origin frame gives us;
// past this wait the source has stayed silent, so the copy says "may be down"
// instead of claiming a failure we cannot see
const SLOW_AFTER_MS = 8000;
// hold the boot overlay briefly so an instant frame never flashes it
const BOOT_DELAY_MS = 220;
const CONTROLS_HIDE_MS = 4000;

const ACTION_BASE =
  "flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-[250ms] ease-smooth [@media(any-pointer:coarse)]:min-h-11";
const ACTION_PRIMARY = `${ACTION_BASE} bg-white/10 text-ink hover:bg-white/20`;
const ACTION_SECONDARY = `${ACTION_BASE} border border-hairline bg-white/[0.05] font-medium text-ink-dim hover:border-white/20 hover:bg-white/15 hover:text-ink`;
const OVERLAY_BUTTON =
  "grid size-10 shrink-0 place-items-center rounded-full border border-white/25 bg-black/55 text-ink backdrop-blur-sm transition-colors duration-[250ms] ease-smooth hover:border-white/60 hover:bg-black/70 [@media(any-pointer:coarse)]:size-11";

function statusHeading(
  providerName: string | null,
  slow: boolean,
): string {
  if (slow) {
    return providerName
      ? `${providerName} has not responded yet`
      : "The source has not responded yet";
  }
  return providerName
    ? `Connecting to ${providerName}`
    : "Connecting to the source";
}

export default function TheaterPlayer({
  src,
  frameTitle,
  providerName,
  alternates,
  onSelectAlternate,
  onNextServer,
  ambientColor,
  dimmed,
  sandboxed,
  reloadSignal = 0,
  resumeSeconds = 0,
  onPositionReport,
}: TheaterPlayerProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const frameNodeRef = useRef<HTMLIFrameElement | null>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const reloadButtonRef = useRef<HTMLButtonElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const seekTimersRef = useRef<number[]>([]);
  const controlsId = useId();

  const [reloadNonce, setReloadNonce] = useState(0);
  const frameKey = `${src}::${reloadNonce}::${reloadSignal}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [slowKey, setSlowKey] = useState<string | null>(null);
  const [bootVisible, setBootVisible] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);

  const {
    isFullscreen,
    supported: fullscreenSupported,
    toggleFullscreen,
  } = useElementFullscreen(stageRef);

  const loaded = loadedKey === frameKey;
  const slow = slowKey === frameKey;
  const showBoot = !loaded && bootVisible;

  useEffect(() => {
    if (loaded) {
      return;
    }
    const timer = window.setTimeout(
      () => setBootVisible(true),
      BOOT_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [frameKey, loaded]);

  useEffect(() => {
    if (loaded) {
      return;
    }
    const timer = window.setTimeout(() => setSlowKey(frameKey), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [frameKey, loaded]);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleControlsHide = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      hideTimerRef.current = null;
      const focused = document.activeElement;
      // keep it open only for keyboard focus, never for a sticky touch focus
      const keyboardFocused =
        focused instanceof HTMLElement &&
        controlsRef.current?.contains(focused) &&
        focused.matches(":focus-visible");
      if (!keyboardFocused) {
        setControlsOpen(false);
      }
    }, CONTROLS_HIDE_MS);
  }, [clearHideTimer]);

  const openControls = useCallback(() => {
    setControlsOpen(true);
    scheduleControlsHide();
  }, [scheduleControlsHide]);

  useEffect(() => clearHideTimer, [clearHideTimer]);

  const onControlsFocus = (event: FocusEvent<HTMLDivElement>) => {
    if (!controlsOpen && (event.target as Node | null) === moreButtonRef.current) {
      return;
    }
    openControls();
  };

  const onControlsBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && controlsRef.current?.contains(next)) {
      return;
    }
    scheduleControlsHide();
  };

  const onControlsKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || !controlsOpen) {
      return;
    }
    event.stopPropagation();
    clearHideTimer();
    setControlsOpen(false);
    moreButtonRef.current?.focus();
  };

  const toggleControls = (event: MouseEvent<HTMLButtonElement>) => {
    if (controlsOpen) {
      clearHideTimer();
      setControlsOpen(false);
      return;
    }
    openControls();
    if (event.detail === 0) {
      window.requestAnimationFrame(() => reloadButtonRef.current?.focus());
    }
  };

  const onToggleFullscreen = () => {
    toggleFullscreen();
    openControls();
  };

  const attachFrame = useCallback((node: HTMLIFrameElement | null) => {
    // keep the newest frame only; an exiting frame's null ref is ignored
    if (node) {
      frameNodeRef.current = node;
    }
  }, []);

  const clearSeekTimers = useCallback(() => {
    for (const timer of seekTimersRef.current) {
      window.clearTimeout(timer);
    }
    seekTimersRef.current = [];
  }, []);

  useEffect(() => clearSeekTimers, [clearSeekTimers]);

  // Some embeds post their playback position to the parent. Only accept
  // messages from this frame's own window, so unrelated page traffic and
  // other frames cannot move the saved position.
  useEffect(() => {
    if (!onPositionReport) {
      return;
    }
    const onMessage = (event: MessageEvent) => {
      const frame = frameNodeRef.current;
      if (!frame || event.source !== frame.contentWindow) {
        return;
      }
      const report = parsePlayerMessage(event.data);
      if (report) {
        onPositionReport(report.currentTimeSeconds, report.durationSeconds);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onPositionReport]);

  const tryResumeSeek = (frame: HTMLIFrameElement) => {
    if (resumeSeconds < 15 || !frame.contentWindow) {
      return;
    }
    let origin = "*";
    try {
      origin = new URL(src).origin;
    } catch {
      origin = "*";
    }
    const target = Math.floor(resumeSeconds);
    const payloads: unknown[] = [
      { event: "seek", time: target },
      { type: "seek", currentTime: target },
      JSON.stringify({ event: "seek", seekTo: target }),
    ];
    clearSeekTimers();
    for (const delay of [400, 1200, 2500, 4500]) {
      seekTimersRef.current.push(
        window.setTimeout(() => {
          if (frameNodeRef.current !== frame || !frame.contentWindow) {
            return;
          }
          for (const payload of payloads) {
            frame.contentWindow.postMessage(payload, origin);
          }
        }, delay),
      );
    }
  };

  const handleFrameLoad = (frame: HTMLIFrameElement) => {
    // the outgoing frame can still fire during its exit fade
    if (frame !== frameNodeRef.current) {
      return;
    }
    setLoadedKey(frameKey);
    setBootVisible(false);
    openControls();
    tryResumeSeek(frame);
  };

  const reloadFrame = () => {
    clearHideTimer();
    setControlsOpen(false);
    setReloadNonce((nonce) => nonce + 1);
  };

  return (
    <div
      ref={stageRef}
      className={
        isFullscreen
          ? "relative flex h-full w-full items-center justify-center bg-canvas"
          : "relative"
      }
    >
      <AnimatePresence>
        {ambientColor && !isFullscreen && (
          <motion.div
            key={ambientColor}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-24 -top-16 bottom-0 -z-10"
            style={{
              background: `radial-gradient(55% 55% at 50% 35%, ${ambientColor} 0%, transparent 70%)`,
              filter: "blur(120px)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: dimmed ? 0.02 : 0.18 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: EXPO_OUT }}
          />
        )}
      </AnimatePresence>
      <motion.div
        initial={{ scale: 0.98, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={SPRING_STAGE}
        aria-busy={!loaded}
        className={`relative mx-auto aspect-video overflow-hidden bg-canvas ${
          isFullscreen
            ? "w-full rounded-none border-0 shadow-none [@supports(height:100dvh)]:w-[min(100%,calc(100dvh_*_16_/_9))]"
            : "w-full rounded-hero border border-rim shadow-[0_30px_70px_-30px_rgba(0,0,0,0.85)]"
        }`}
      >
        {/* the screen is the one elevated object in a dark room, the only surface allowed a shadow */}
        <AnimatePresence initial={false}>
          <motion.div
            key={frameKey}
            initial={{ opacity: 0, scale: 0.992 }}
            animate={{
              opacity: 1,
              scale: 1,
              transition: { duration: 0.36, ease: EXPO_OUT },
            }}
            exit={{ opacity: 0, transition: { duration: 0.18, ease: EXPO_IN } }}
            className="absolute inset-0"
          >
            {/* sandbox keeps scripts/HLS working while forbidding popups,
                top-level redirects, and modal ad traps that embeds attempt;
                a sandbox-bypass source drops it entirely, flagged in Sources */}
            <iframe
              ref={attachFrame}
              src={src}
              title={frameTitle}
              referrerPolicy="no-referrer"
              allowFullScreen
              loading="eager"
              sandbox={sandboxed ? SANDBOX_FLAGS : undefined}
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              onLoad={(event) => handleFrameLoad(event.currentTarget)}
              className="h-full w-full border-0"
            />
          </motion.div>
        </AnimatePresence>

        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-10 ${
            isFullscreen
              ? ""
              : "rounded-hero ring-1 ring-inset ring-white/[0.04]"
          }`}
        />

        <AnimatePresence>
          {showBoot && (
            <motion.div
              key="theater-boot"
              initial={{ opacity: 0 }}
              animate={{
                opacity: 1,
                transition: { duration: 0.22, ease: EXPO_OUT },
              }}
              exit={{ opacity: 0, transition: { duration: 0.16, ease: EXPO_IN } }}
              className="absolute inset-0 z-20 overflow-y-auto bg-canvas"
            >
              <div
                className={`flex min-h-full flex-col items-center justify-center gap-3 text-center ${
                  isFullscreen
                    ? "px-[max(1.5rem,env(safe-area-inset-left))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]"
                    : "px-6 py-6"
                }`}
              >
                <span className="grid size-10 place-items-center rounded-full border border-hairline bg-white/[0.05] text-ink-dim">
                  <Film size={18} aria-hidden="true" />
                </span>

                <div
                  role="status"
                  aria-live="polite"
                  className="flex max-w-lg flex-col items-center gap-2"
                >
                  <p className="text-balance font-display text-lg font-bold text-ink">
                    {statusHeading(providerName, slow)}
                  </p>
                  <div
                    aria-hidden="true"
                    className="relative h-1 w-40 overflow-hidden rounded-full bg-white/[0.07]"
                  >
                    <div className="shimmer absolute inset-0" />
                  </div>
                  <p className="text-sm leading-relaxed text-ink-dim">
                    {slow
                      ? "This source may be down right now. Try another server, or reload the frame. It keeps trying behind this message."
                      : "The player opens inside this frame. Slower sources can take a few seconds."}
                  </p>
                </div>

                <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                  {onNextServer && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95, transition: SPRING_SNAPPY }}
                      onClick={onNextServer}
                      className={ACTION_PRIMARY}
                    >
                      <SkipForward size={15} aria-hidden="true" />
                      Try next server
                    </motion.button>
                  )}
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95, transition: SPRING_SNAPPY }}
                    onClick={reloadFrame}
                    className={ACTION_SECONDARY}
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                    Reload frame
                  </motion.button>
                  {fullscreenSupported && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95, transition: SPRING_SNAPPY }}
                      onClick={onToggleFullscreen}
                      className={ACTION_SECONDARY}
                    >
                      {isFullscreen ? (
                        <Minimize2 size={15} aria-hidden="true" />
                      ) : (
                        <Maximize2 size={15} aria-hidden="true" />
                      )}
                      {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                    </motion.button>
                  )}
                </div>

                {alternates.length > 0 && (
                  <div className="mt-1 flex max-w-xl flex-col items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                      Other servers
                    </span>
                    <div
                      role="group"
                      aria-label="Other servers"
                      className="flex flex-wrap items-center justify-center gap-2"
                    >
                      {alternates.slice(0, 4).map((alternate) => (
                        <motion.button
                          key={alternate.id}
                          type="button"
                          whileTap={{ scale: 0.95, transition: SPRING_SNAPPY }}
                          onClick={() => onSelectAlternate(alternate.id)}
                          className="min-h-10 rounded-full border border-hairline bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors duration-[250ms] ease-smooth hover:border-white/25 hover:bg-white/15 [@media(any-pointer:coarse)]:min-h-11"
                        >
                          {alternate.name}
                        </motion.button>
                      ))}
                    </div>
                  </div>
                )}

                {slow && sandboxed && (
                  <p className="mt-1 max-w-lg text-xs leading-relaxed text-ink-dim">
                    Some sources block sandboxed frames. Try switching servers
                    or enabling Compatibility mode in{" "}
                    <Link
                      to="/settings"
                      className="font-medium text-ink underline underline-offset-2 hover:text-white"
                    >
                      Settings
                    </Link>
                    .
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {loaded && (
          <div
            ref={controlsRef}
            role="group"
            aria-label="Player controls"
            onFocusCapture={onControlsFocus}
            onBlurCapture={onControlsBlur}
            onKeyDown={onControlsKeyDown}
            className={`absolute z-20 flex items-center gap-2 ${
              isFullscreen
                ? "right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))]"
                : "right-3 top-3"
            }`}
          >
            <AnimatePresence initial={false}>
              {controlsOpen && (
                <motion.div
                  key="stage-controls"
                  id={controlsId}
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0, transition: { duration: 0.2, ease: EXPO_OUT } }}
                  exit={{ opacity: 0, x: 8, transition: { duration: 0.16, ease: EXPO_IN } }}
                  className="flex items-center gap-2"
                >
                  <button
                    ref={reloadButtonRef}
                    type="button"
                    onClick={reloadFrame}
                    aria-label="Reload frame"
                    title="Reload frame"
                    className={OVERLAY_BUTTON}
                  >
                    <RotateCcw size={17} aria-hidden="true" />
                  </button>
                  {fullscreenSupported && (
                    <button
                      type="button"
                      onClick={onToggleFullscreen}
                      aria-label={
                        isFullscreen ? "Exit fullscreen" : "Enter fullscreen"
                      }
                      title={
                        isFullscreen ? "Exit fullscreen" : "Enter fullscreen"
                      }
                      className={OVERLAY_BUTTON}
                    >
                      {isFullscreen ? (
                        <Minimize2 size={17} aria-hidden="true" />
                      ) : (
                        <Maximize2 size={17} aria-hidden="true" />
                      )}
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
            <button
              ref={moreButtonRef}
              type="button"
              aria-expanded={controlsOpen}
              aria-controls={controlsOpen ? controlsId : undefined}
              aria-label={
                controlsOpen ? "Hide player controls" : "Show player controls"
              }
              title={
                controlsOpen ? "Hide player controls" : "Show player controls"
              }
              onClick={toggleControls}
              className={OVERLAY_BUTTON}
            >
              <MoreHorizontal size={18} aria-hidden="true" />
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
