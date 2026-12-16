import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { TheaterIcon } from "./TheaterIcon";
import { useElementFullscreen } from "../../hooks/useElementFullscreen";
import { observePlayerFrame, type PositionReporter } from "../../services/watchProgress";
import { confirmedMediaError, OPENING_HINT_MS, OPENING_LIMIT_MS, PLAYBACK_STALL_MS,
  stalledPlayback, VIDEO_START_LIMIT_MS, type SourceFailure } from "../../services/playbackRecovery";
import { Signature } from "../shell/Signature";
import { NativeTransport } from "./NativeTransport";
import ServerBar from "./ServerBar";

export type PlaybackState = "playing" | "paused" | null;

interface TheaterPlayerProps {
  onPlayback: (state: PlaybackState) => void;
  onNativeVideo?: (video: HTMLVideoElement | null) => void;
  src: string;
  frameTitle: string;
  providerName: string;
  activeProviderId: string;
  eligibleProviderIds: string[];
  onSourceFailure: (failure: SourceFailure) => void;
  onSelectProvider: (id: string) => void;
  onNextServer?: () => void;
  dimmed: boolean;
  wide: boolean;
  onToggleWide: () => void;
  onToggleLights: () => void;
  sandboxed: boolean;
  resumeSeconds: number;
  onPositionReport: PositionReporter;
  onReload: () => void;
}

const SANDBOX_FLAGS =
  "allow-scripts allow-same-origin allow-forms allow-presentation allow-orientation-lock";

// The parent keys this component to a single provider/episode/reload session.
export default function TheaterPlayer({
  src, frameTitle, providerName, activeProviderId, eligibleProviderIds, onSourceFailure, onSelectProvider, onNextServer, dimmed, wide,
  onToggleWide, onToggleLights, sandboxed, resumeSeconds, onPositionReport, onReload, onPlayback, onNativeVideo,
}: TheaterPlayerProps) {
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const { isFullscreen, supported, toggleFullscreen } = useElementFullscreen(stage);
  const [phase, setPhase] = useState<"opening" | "slow" | "error" | "loaded">("opening");
  const [native, setNative] = useState<HTMLVideoElement | null>(null);
  const [refused, setRefused] = useState(false);
  const [offline, setOffline] = useState(() => !navigator.onLine);
  const load = useRef(false);
  const detected = useRef<SourceFailure | null>(null);
  const report = useRef(onSourceFailure);
  const pending = phase === "opening";
  const ready = phase === "loaded";

  useLayoutEffect(() => { report.current = onSourceFailure; }, [onSourceFailure]);

  const failure = useRef<(reason: SourceFailure) => void>(() => {});
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const release = observePlayerFrame(el, resumeSeconds, onPositionReport);
    let mediaDoc: Document | null = null;
    let video: HTMLVideoElement | null = null;
    let queued: SourceFailure | null = null;
    let opening = 0;
    let videoStart = 0;
    let stalled = 0;
    let lastPosition = 0;
    let lastTick = performance.now();
    const events = ["loadedmetadata", "emptied", "error", "playing", "pause", "seeked"];
    const canRecover = () => navigator.onLine && document.visibilityState !== "hidden";
    const fail = (reason: SourceFailure) => {
      if (detected.current) return;
      if (!canRecover()) { queued = reason; return; }
      detected.current = reason;
      setPhase("error");
      report.current(reason);
    };
    failure.current = fail;
    const update = (event?: Event) => {
      const found = mediaDoc?.querySelector("video") ?? null;
      if (video !== found) {
        video = found;
        lastPosition = found?.currentTime ?? 0;
        videoStart = stalled = 0;
      }
      if (event?.type === "playing" || event?.type === "pause" || event?.type === "seeked") stalled = 0;
      if (video && confirmedMediaError(video.error?.code)) fail("media-error");
      setNative((previous) => {
        const next = video && video.readyState >= 1 && !video.error ? video : null;
        return previous === next ? previous : next;
      });
    };
    const observer = new MutationObserver(() => update());
    const detach = () => {
      observer.disconnect();
      for (const name of events) mediaDoc?.removeEventListener(name, update, true);
      mediaDoc = null;
    };
    const connect = () => {
      detach();
      mediaDoc = el.contentDocument;
      if (mediaDoc) {
        observer.observe(mediaDoc, { childList: true, subtree: true });
        for (const name of events) mediaDoc.addEventListener(name, update, true);
      }
      update();
    };
    const connection = () => {
      setOffline(!navigator.onLine);
      lastTick = performance.now();
    };
    const visibility = () => { lastTick = performance.now(); };
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min(1000, now - lastTick);
      lastTick = now;
      if (!canRecover() || detected.current) return;
      if (queued) { fail(queued); return; }
      if (!load.current) {
        opening += delta;
        if (opening >= OPENING_LIMIT_MS) fail("opening-timeout");
        else if (opening >= OPENING_HINT_MS) setPhase("slow");
        return;
      }
      if (!video) return;
      if (confirmedMediaError(video.error?.code)) { fail("media-error"); return; }
      // An actual video selecting a resource is distinguishable from an
      // opaque iframe or an idle "tap play" screen.
      if (video.readyState === 0 && video.networkState === 2) {
        videoStart += delta;
        if (videoStart >= VIDEO_START_LIMIT_MS) fail("opening-timeout");
      } else videoStart = 0;
      if (!stalledPlayback(video) || Math.abs(video.currentTime - lastPosition) > 0.08) stalled = 0;
      else {
        stalled += delta;
        if (stalled >= PLAYBACK_STALL_MS) fail("stalled");
      }
      lastPosition = video.currentTime;
    }, 1000);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    document.addEventListener("visibilitychange", visibility);
    el.addEventListener("load", connect);
    return () => {
      failure.current = () => {};
      window.clearInterval(timer);
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
      document.removeEventListener("visibilitychange", visibility);
      detach();
      el.removeEventListener("load", connect);
      release();
    };
  }, [resumeSeconds, onPositionReport]);

  useEffect(() => {
    onNativeVideo?.(native);
    return () => onNativeVideo?.(null);
  }, [native, onNativeVideo]);

  useEffect(() => {
    if (!native) {
      onPlayback(null);
      return;
    }
    const sync = () => onPlayback(
      native.ended ? null : !native.paused ? "playing" : native.currentTime > 0 ? "paused" : null,
    );
    const events = ["playing", "pause", "ended", "seeked"];
    sync();
    for (const name of events) native.addEventListener(name, sync);
    return () => {
      for (const name of events) native.removeEventListener(name, sync);
    };
  }, [native, onPlayback]);

  useEffect(() => {
    const node = stage.current;
    const onError = () => setRefused(true);
    node?.addEventListener("fullscreenerror", onError);
    node?.addEventListener("webkitfullscreenerror", onError);
    return () => {
      node?.removeEventListener("fullscreenerror", onError);
      node?.removeEventListener("webkitfullscreenerror", onError);
    };
  }, []);

  return (
    <div ref={stage} className="booth-projector" data-full={isFullscreen} data-local={!!native && ready}>
      <div className="booth-frame" aria-busy={pending}>
        <iframe
          ref={frame}
          src={src}
          title={frameTitle}
          referrerPolicy="no-referrer"
          allowFullScreen
          loading="eager"
          sandbox={sandboxed ? SANDBOX_FLAGS : undefined}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          onLoad={() => {
            load.current = true;
            if (!detected.current) setPhase("loaded");
          }}
          onError={() => failure.current("frame-error")}
          tabIndex={ready ? 0 : -1}
        />
        {!ready && <div className="booth-loading">
          <Signature compact />
          <span role="status">
            {pending ? `Opening ${providerName}` :
              phase === "slow" ? `${providerName} is taking longer than usual.` : `Playback failed on ${providerName}.`}
          </span>
          {pending ? <span className="shimmer" aria-hidden /> : (
            <div>
              <button type="button" className="booth-ctl" onClick={onReload}><TheaterIcon command="reload" size={16} />Retry</button>
              {onNextServer && <button type="button" className="booth-ctl" onClick={onNextServer}>
                <TheaterIcon command="next" size={16} />Try next server
              </button>}
            </div>
          )}
        </div>}
      </div>
      {ready && native && <NativeTransport video={native} />}
      {offline && <p role="status" className="booth-hint">You’re offline. Recovery will wait for the connection.</p>}
      <ServerBar activeProviderId={activeProviderId} eligibleProviderIds={eligibleProviderIds} dimmed={dimmed} wide={wide} full={isFullscreen} pending={pending}
        onToggleLights={onToggleLights} onToggleWide={onToggleWide} onReload={onReload}
        onSelect={onSelectProvider}
        onToggleFullscreen={supported ? () => { setRefused(false); toggleFullscreen(); } : undefined} />
      {refused && <p role="status" className="booth-hint">Fullscreen was blocked. Try the player's own fullscreen button.</p>}
    </div>
  );
}
