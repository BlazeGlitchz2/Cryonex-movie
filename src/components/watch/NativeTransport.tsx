import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { TheaterIcon } from "./TheaterIcon";
import { formatPlaybackTime } from "../../services/watchProgress";

// A finite metadata duration does not mean a stream lets us seek.
function bounds(video: HTMLVideoElement) {
  const ranges = video.seekable;
  if (!Number.isFinite(video.duration) || !ranges.length) return null;
  const start = ranges.start(0);
  const end = Math.min(video.duration, ranges.end(ranges.length - 1));
  return end > start ? { start, end } : null;
}

function seekVideo(element: HTMLVideoElement, at: number) {
  element.currentTime = at;
}

function toggleMute(element: HTMLVideoElement) {
  element.muted = !element.muted;
}

export function NativeTransport({ video }: { video: HTMLVideoElement }) {
  const [playing, setPlaying] = useState(!video.paused);
  const [muted, setMuted] = useState(video.muted);
  const [time, setTime] = useState(video.currentTime);
  const [duration, setDuration] = useState(video.duration);
  const [range, setRange] = useState(() => bounds(video));
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const pendingPlay = useRef(false);
  useEffect(() => {
    const sync = () => {
      setPlaying(!video.paused);
      setMuted(video.muted);
      setTime(video.currentTime);
      setDuration(video.duration);
      setRange(bounds(video));
    };
    sync();
    const events = ["play", "pause", "ended", "volumechange", "durationchange", "progress", "canplay", "seeked", "timeupdate"];
    for (const event of events) video.addEventListener(event, sync);
    return () => { for (const event of events) video.removeEventListener(event, sync); };
  }, [video]);

  async function toggle() {
    if (pendingPlay.current) return;
    setError("");
    if (!video.paused) return video.pause();
    pendingPlay.current = true;
    setPending(true);
    try {
      await video.play();
    } catch {
      setError("Use Play inside the player to start this video.");
    } finally {
      pendingPlay.current = false;
      setPending(false);
    }
  }

  function seek(seconds: number) {
    if (!range) return;
    setError("");
    try {
      const at = Math.max(range.start, Math.min(seconds, range.end));
      const intervals = video.seekable;
      for (let i = 0; i < intervals.length; i++) {
        if (at >= intervals.start(i) && at <= intervals.end(i)) {
          seekVideo(video, at);
          setTime(video.currentTime);
          return;
        }
      }
    } catch {
      // A live stream may change ranges before the seek is applied.
    }
    setError("This section isn’t seekable. Use the player timeline instead.");
  }

  function mute() {
    toggleMute(video);
  }

  function shortcuts(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    switch (event.key.toLowerCase()) {
      case "k": if (!event.repeat) void toggle(); break;
      case "m": if (!event.repeat) mute(); break;
      case "j": seek(video.currentTime - 10); break;
      case "l": seek(video.currentTime + 10); break;
      default: return;
    }
    event.preventDefault();
  }

  const fill = range ? Math.max(0, Math.min(1, (time - range.start) / (range.end - range.start))) : 0;
  return (
    <div className="booth-native" role="group" aria-label="Video playback" onKeyDown={shortcuts}>
      <button className="booth-icon booth-play" type="button" onClick={toggle} aria-keyshortcuts="K"
        aria-label={playing ? "Pause video" : "Play video"} title={playing ? "Pause (K)" : "Play (K)"} disabled={pending} aria-busy={pending}>
        {playing ? <TheaterIcon command="pause" size={18} solid /> : <TheaterIcon command="play" size={18} solid />}
      </button>
      {range && (
        <>
          <button type="button" className="booth-icon booth-skip" onClick={() => seek(video.currentTime - 10)}
            disabled={time <= range.start} aria-label="Back 10 seconds" aria-keyshortcuts="J" title="Back 10 seconds (J)">
            <TheaterIcon command="rewind" size={25} /><span aria-hidden>10</span>
          </button>
          <button type="button" className="booth-icon booth-skip" onClick={() => seek(video.currentTime + 10)}
            disabled={time >= range.end} aria-label="Forward 10 seconds" aria-keyshortcuts="L" title="Forward 10 seconds (L)">
            <TheaterIcon command="forward" size={25} /><span aria-hidden>10</span>
          </button>
          <div className="booth-timeline">
            <span>{formatPlaybackTime(time)}</span>
            <input aria-label="Seek video" type="range" min={range.start} max={range.end} value={time} step="0.1"
              style={{ "--booth-played": `${fill * 100}%` } as CSSProperties}
              aria-valuetext={`${formatPlaybackTime(time)} of ${formatPlaybackTime(duration)}`}
              onChange={(e) => seek(e.currentTarget.valueAsNumber)} />
            <span>{formatPlaybackTime(duration)}</span>
          </div>
        </>
      )}
      <button type="button" className="booth-icon" aria-label={muted ? "Unmute video" : "Mute video"}
        aria-keyshortcuts="M" title={muted ? "Unmute (M)" : "Mute (M)"} onClick={mute}>
        {muted ? <TheaterIcon command="unmute" size={19} /> : <TheaterIcon command="mute" size={19} />}
      </button>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
