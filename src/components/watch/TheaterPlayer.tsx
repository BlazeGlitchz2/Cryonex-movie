import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { RefreshCw, SkipForward } from "lucide-react";
import { useElementFullscreen } from "../../hooks/useElementFullscreen";
import { observePlayerFrame, type PositionReporter } from "../../services/watchProgress";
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
  src, frameTitle, providerName, onSelectProvider, onNextServer, dimmed, wide,
  onToggleWide, onToggleLights, sandboxed, resumeSeconds, onPositionReport, onReload, onPlayback, onNativeVideo,
}: TheaterPlayerProps) {
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const { isFullscreen, supported, toggleFullscreen } = useElementFullscreen(stage);
  const [phase, setPhase] = useState<"opening" | "slow" | "error" | "loaded">("opening");
  const [native, setNative] = useState<HTMLVideoElement | null>(null);
  const [refused, setRefused] = useState(false);
  const pending = phase === "opening";
  const ready = phase === "loaded";

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setPhase("slow"), 8000);
    return () => window.clearTimeout(timer);
  }, [pending]);

  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const release = observePlayerFrame(el, resumeSeconds, onPositionReport);
    let mediaDoc: Document | null = null;
    const events = ["loadedmetadata", "emptied", "error"];
    const update = () => {
      const video = mediaDoc?.querySelector("video");
      setNative(video && video.readyState >= 1 && !video.error ? video : null);
    };
    const observer = new MutationObserver(update);
    const detach = () => {
      observer.disconnect();
      for (const name of events) mediaDoc?.removeEventListener(name, update, true);
      mediaDoc = null;
    };
    function connect() {
      detach();
      mediaDoc = el?.contentDocument ?? null;
      if (mediaDoc) {
        observer.observe(mediaDoc, { childList: true, subtree: true });
        for (const name of events) mediaDoc.addEventListener(name, update, true);
      }
      update();
    }
    el.addEventListener("load", connect);
    return () => {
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
          onLoad={() => setPhase("loaded")}
          onError={() => setPhase("error")}
          tabIndex={ready ? 0 : -1}
        />
        {!ready && <div className="booth-loading">
          <Signature compact />
          <span role="status">
            {pending ? `Opening ${providerName}` :
              phase === "slow" ? `${providerName} is taking longer than usual.` : `Couldn't open ${providerName}.`}
          </span>
          {pending ? <span className="shimmer" aria-hidden /> : (
            <div>
              <button type="button" className="booth-ctl" onClick={onReload}><RefreshCw size={16} />Retry</button>
              {onNextServer && <button type="button" className="booth-ctl" onClick={onNextServer}>
                <SkipForward size={16} />Try next server
              </button>}
            </div>
          )}
        </div>}
      </div>
      {ready && native && <NativeTransport video={native} />}
      <ServerBar dimmed={dimmed} wide={wide} full={isFullscreen} pending={pending}
        onToggleLights={onToggleLights} onToggleWide={onToggleWide} onReload={onReload}
        onSelect={onSelectProvider}
        onToggleFullscreen={supported ? () => { setRefused(false); toggleFullscreen(); } : undefined} />
      {refused && <p role="status" className="booth-hint">Fullscreen was blocked. Try the player's own fullscreen button.</p>}
    </div>
  );
}
