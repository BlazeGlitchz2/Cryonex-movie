import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { formatPlaybackTime } from "../../services/watchProgress";

function seekVideo(element: HTMLVideoElement, time: number) {
  element.currentTime = time;
}

function toggleMute(element: HTMLVideoElement) {
  element.muted = !element.muted;
}

// A matching message origin does not grant media control. Only expose this
// remote for a real, readable video element in the currently loaded frame.
export function NativeTransport({ video }: { video: HTMLVideoElement }) {
  const [playing, setPlaying] = useState(!video.paused);
  const [muted, setMuted] = useState(video.muted);
  const [time, setTime] = useState(video.currentTime);
  const [duration, setDuration] = useState(video.duration);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const pendingPlay = useRef(false);
  const canSeek = Number.isFinite(duration) && duration > 0;
  useEffect(() => {
    const sync = () => {
      setPlaying(!video.paused);
      setMuted(video.muted);
      setTime(video.currentTime);
      setDuration(video.duration);
    };
    sync();
    const events = ["play", "pause", "ended", "volumechange", "durationchange", "seeked", "timeupdate"];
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
    setError("");
    try {
      const at = Math.max(0, Math.min(seconds, duration));
      seekVideo(video, at);
      // A controlled slider must reflect the user input before the async
      // media seek event, or React snaps the thumb back on keyup.
      setTime(at);
    } catch {
      setError("This video can't seek here. Use the player timeline instead.");
    }
  }

  return (
    <div className="booth-native" role="group" aria-label="Video playback">
      <button className="booth-icon" type="button" onClick={toggle}
        aria-label={playing ? "Pause video" : "Play video"} title={playing ? "Pause" : "Play"} disabled={pending} aria-busy={pending}>
        {playing ? <Pause size={17} fill="currentColor" aria-hidden /> : <Play size={17} fill="currentColor" aria-hidden />}
      </button>
      {canSeek && (
        <>
          <button type="button" className="booth-icon" onClick={() => seek(video.currentTime - 10)}
            disabled={time <= 0} aria-label="Back 10 seconds" title="Back 10 seconds"><RotateCcw size={16} /></button>
          <button type="button" className="booth-icon" onClick={() => seek(video.currentTime + 10)}
            disabled={time >= duration} aria-label="Forward 10 seconds" title="Forward 10 seconds"><RotateCw size={16} /></button>
          <span>{formatPlaybackTime(time)}</span>
          <input aria-label="Seek video" type="range" min="0" max={duration} value={time} step="0.1"
            aria-valuetext={formatPlaybackTime(time)} onChange={(e) => seek(e.currentTarget.valueAsNumber)} />
          <span>{formatPlaybackTime(duration)}</span>
        </>
      )}
      <button type="button" className="booth-icon" aria-label={muted ? "Unmute video" : "Mute video"} title={muted ? "Unmute" : "Mute"}
        onClick={() => toggleMute(video)}>
        {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
      </button>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
