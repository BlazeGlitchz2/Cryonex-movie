import { useEffect, useRef, useState } from "react";
import { Copy, Radio } from "lucide-react";
import { TheaterIcon } from "./TheaterIcon";
import { useLocation } from "react-router-dom";
import { formatPlaybackTime } from "../../services/watchProgress";
import "./watch-party.css";

type RoomMedia = { type: "movie" | "tv"; id: number; season: number | null; episode: number | null };
type Timeline = { playing: boolean; position: number; rate: number };
type Room = {
  media: RoomMedia;
  timeline: Timeline & { at: number };
  version: number;
  expires: number;
  now: number;
};
type Connection = { room: string; host?: string };
type RoomSample = { snapshot: Room; received: number };

class PartyError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
async function request<T>(body: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/watch-party", {
    method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: signal ?? AbortSignal.timeout(8500),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new PartyError(response.status, result?.error ?? "Couldn’t connect to the watch party.");
  }
  return result as T;
}
const showTime = (seconds: number) => formatPlaybackTime(Math.floor(seconds));
const mediaKey = (media: RoomMedia) => [media.type, media.id, media.season, media.episode].join(":");
function roomPosition(sample: RoomSample) {
  const { timeline, now } = sample.snapshot;
  return Math.min(86400, timeline.position + (timeline.playing
    ? (Math.max(0, now - timeline.at) + Math.max(0, performance.now() - sample.received)) / 1000 * timeline.rate
    : 0));
}
function clockInput(raw: string) {
  const text = raw.trim();
  if (!/^\d{1,5}(:[0-5]\d){0,2}$/.test(text)) return null;
  const seconds = text.split(":").reduce((time, part) => time * 60 + Number(part), 0);
  return seconds <= 86400 ? seconds : null;
}

export default function WatchParty({ media, video }: { media: RoomMedia; video: HTMLVideoElement | null }) {
  const location = useLocation();
  const fromInvite = /^#party=([A-Za-z0-9_-]{32})$/.exec(location.hash)?.[1];
  const [openOverride, setOpenOverride] = useState<boolean | null>(null);
  const expanded = openOverride ?? Boolean(fromInvite);
  const [connection, setConnection] = useState<Connection | null>(null);
  const [sample, setSample] = useState<RoomSample | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState("0:00");
  const [follow, setFollow] = useState(false);
  const [tapNeeded, setTapNeeded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inviteInput, setInviteInput] = useState<HTMLTextAreaElement | null>(null);
  const alive = useRef(false);
  const current = useRef<Connection | null>(null);
  const waiting = useRef<Timeline | null>(null);
  const writing = useRef(false);
  const [, tick] = useState(0);
  useEffect(() => {
    alive.current = true;
    function releaseHost() {
      const last = current.current;
      if (!last?.host) return;
      current.current = null;
      void fetch("/api/watch-party", {
        method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close", ...last }),
      }).catch(() => undefined);
    }
    window.addEventListener("pagehide", releaseHost);
    return () => {
      window.removeEventListener("pagehide", releaseHost);
      alive.current = false;
      releaseHost();
      current.current = null;
    };
  }, []);
  const install = (next: Connection | null) => {
    current.current = next;
    waiting.current = null;
    setConnection(next);
  };

  useEffect(() => {
    if (!connection) return;
    const timer = window.setInterval(() => tick((i) => i + 1), 1000);
    return () => window.clearInterval(timer);
  }, [connection]);

  // Only the host sends playback changes. Coalesce events during a write so a
  // pause immediately after a seek isn't dropped or applied out of order.
  async function sendTimeline(next: Timeline) {
    waiting.current = next;
    if (writing.current) return;
    writing.current = true;
    try {
      while (waiting.current && current.current?.host) {
        const timeline = waiting.current;
        const target = current.current;
        waiting.current = null;
        try {
          const updated = await request<Room>({ action: "update", ...target, timeline });
          if (current.current !== target) continue;
          setSample({ snapshot: updated, received: performance.now() });
          setError("");
        } catch (err) {
          if (current.current === target) setError(err instanceof Error ? err.message : "Couldn’t send the update.");
        }
      }
    } finally {
      writing.current = false;
    }
  }
  const sendRef = useRef(sendTimeline);
  useEffect(() => { sendRef.current = sendTimeline; });

  useEffect(() => {
    if (!connection?.host || !video) return;
    const report = () => {
      if (!video.seeking && Number.isFinite(video.currentTime)) {
        void sendRef.current({ position: video.currentTime, rate: video.playbackRate, playing: !video.paused && !video.ended && video.readyState >= 3 });
      }
    };
    const events = ["playing", "pause", "seeked", "ratechange", "ended", "waiting"];
    for (const event of events) video.addEventListener(event, report);
    report();
    return () => {
      for (const event of events) video.removeEventListener(event, report);
      if (current.current === connection && Number.isFinite(video.currentTime)) {
        void sendRef.current({ position: video.currentTime, rate: video.playbackRate, playing: false });
      }
    };
  }, [connection, video]);

  useEffect(() => {
    if (!connection || connection.host) return;
    const abort = new AbortController();
    let timer: number | undefined;
    async function poll(room: string) {
      try {
        const received = await request<Room>({ action: "read", room });
        if (abort.signal.aborted) return;
        setSample({ snapshot: received, received: performance.now() });
        setError("");
      } catch (err) {
        if (abort.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Lost connection to the party.");
        if (err instanceof PartyError && err.status === 404) {
          current.current = null;
          setConnection(null);
          setSample(null);
          setFollow(false);
          return;
        }
      }
      timer = window.setTimeout(() => void poll(room), document.hidden ? 8000 : 2000);
    }
    timer = window.setTimeout(() => void poll(connection.room), 2000);
    return () => { abort.abort(); window.clearTimeout(timer); };
  }, [connection]);

  // No access to arbitrary cross-origin frames: the supplied video is only
  // available for compatible same-origin HTML5 sources (or test fixtures).
  function apply(element: HTMLVideoElement, clock: RoomSample, precise = false) {
    const position = roomPosition(clock);
    const threshold = precise || !clock.snapshot.timeline.playing ? 0.25 : 1.5;
    if (!element.seeking && Math.abs(element.currentTime - position) > threshold) {
      for (let i = 0; i < element.seekable.length; i++) {
        if (position >= element.seekable.start(i) && position <= element.seekable.end(i)) {
          element.currentTime = position;
          break;
        }
      }
    }
    element.playbackRate = clock.snapshot.timeline.rate;
    if (!clock.snapshot.timeline.playing) {
      if (!element.paused) element.pause();
    } else if (element.paused) {
      void element.play().then(
        () => { if (alive.current) setTapNeeded(false); },
        () => { if (alive.current) setTapNeeded(true); },
      );
    }
  }
  useEffect(() => {
    if (!connection || connection.host || !video || !follow) return;
    const rateBeforeFollowing = video.playbackRate;
    return () => { video.playbackRate = rateBeforeFollowing; };
  }, [connection, video, follow]);
  useEffect(() => {
    if (!connection || connection.host || !video || !follow || !sample) return;
    apply(video, sample);
  }, [connection, video, follow, sample]);

  const start = async () => {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      if (fromInvite) {
        const joined = await request<Room>({ action: "read", room: fromInvite });
        if (!alive.current) return;
        if (mediaKey(joined.media) !== mediaKey(media)) {
          throw new Error("This link points to a different movie or episode. Open the original invite.");
        }
        install({ room: fromInvite });
        setSample({ snapshot: joined, received: performance.now() });
      } else {
        const created = await request<{ room: string; host: string; state: Room }>({
          action: "create", media,
          timeline: { position: video?.currentTime ?? 0, playing: !!video && !video.paused && !video.ended && video.readyState >= 3, rate: video?.playbackRate ?? 1 },
        });
        if (!alive.current) return;
        install({ room: created.room, host: created.host });
        setSample({ snapshot: created.state, received: performance.now() });
      }
    } catch (err) {
      if (alive.current) setError(err instanceof Error ? err.message : "Couldn't open the watch party.");
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const leave = async () => {
    if (!connection || busy) return;
    setBusy(true);
    try {
      if (connection.host) await request({ action: "close", ...connection });
      if (!alive.current) return;
      install(null);
      setSample(null);
      setFollow(false);
      setTapNeeded(false);
      setCopied(false);
      setError("");
    } catch (err) {
      if (!alive.current) return;
      if (err instanceof PartyError && err.status === 404) {
        install(null);
        setSample(null);
        setError("");
      } else if (alive.current) setError(err instanceof Error ? err.message : "Couldn't end the party.");
    } finally { if (alive.current) setBusy(false); }
  };
  const invite = connection?.host ? new URL(
    (media.type === "tv" ? location.pathname + "?season=" + media.season + "&episode=" + media.episode : location.pathname)
    + "#party=" + connection.room, window.location.origin,
  ).href : "";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
    } catch {
      inviteInput?.focus();
      inviteInput?.select();
    }
  };
  const sendManual = (playing: boolean) => {
    const position = clockInput(manual);
    if (position === null) return setError("Enter a time like 12:43.");
    void sendTimeline({ position, playing, rate: 1 });
  };
  return <section className="watch-party" aria-label="Watch party">
    <button type="button" className="booth-ctl party-heading" aria-expanded={expanded} onClick={() => setOpenOverride(!expanded)}>
      <TheaterIcon command="party" size={19} /> {connection ? "Watch party · " + (connection.host ? "Hosting" : "Guest") : fromInvite ? "Watch party invite" : "Watch together"}
    </button>
    {expanded && <div className="party-body">
      {!connection ? <>
        <p>{fromInvite ? "Join this private room. You’ll use your own source for playback." : "Start a private room for this movie or episode. Friends bring their own playback source."}</p>
        <button type="button" className="booth-ctl party-primary" onClick={() => void start()} disabled={busy}>
          {busy ? "Connecting…" : fromInvite ? "Join party" : "Start watch party"}
        </button>
      </> : sample && <>
        <div className="party-status">
          <Radio size={16} aria-hidden />
          <strong>{sample.snapshot.timeline.playing ? "Playing" : "Paused"}</strong>
          <time>{showTime(roomPosition(sample))}</time>
          <span>{video ? "Sync-capable player" : "Manual sync for this source"}</span>
        </div>
        {connection.host ? <>
          <label className="party-invite">Private invite link
            <textarea readOnly ref={setInviteInput} value={invite} onFocus={(event) => event.currentTarget.select()} rows={2} />
          </label>
          <button type="button" className="booth-ctl" onClick={() => void copy()}>
            <Copy size={15} aria-hidden /> {copied ? "Copied" : "Copy invite"}
          </button>
          {video ? <p>Play, pause or seek in your player to update the room.</p> : <>
            <p>This player can’t report its controls. Send your timestamp when you play or pause so guests can match it.</p>
            <label className="party-time">Your playback time
              <input value={manual} placeholder="mm:ss" maxLength={12} onChange={(event) => setManual(event.currentTarget.value)} />
            </label>
            <div className="party-buttons">
              <button type="button" className="booth-ctl" onClick={() => sendManual(true)}>Send playing</button>
              <button type="button" className="booth-ctl" onClick={() => sendManual(false)}>Send paused</button>
            </div>
          </>}
          <p>Keep this tab open to host. The link expires after four hours.</p>
        </> : video ? <>
          <button type="button" className="booth-ctl party-primary" onClick={() => {
            if (follow && !tapNeeded) { setFollow(false); return; }
            setFollow(true);
            setTapNeeded(false);
            // Prime playback only on a user click; the follow effect applies
            // the clock and seeks after it captures the original speed.
            if (sample.snapshot.timeline.playing) void video.play().catch(() => undefined);
          }}>{tapNeeded ? "Tap to play in sync" : follow ? "Stop following" : "Follow host playback"}</button>
          <p>{follow ? "Following the host’s play, pause and seek changes." : "Following starts only after you tap."}</p>
        </> : <p>Use your player’s controls to match the room time and play/pause state. This source doesn’t support automatic sync.</p>}
        <button type="button" className="booth-ctl" onClick={() => void leave()} disabled={busy}>
          {connection.host ? "End party" : "Leave party"}
        </button>
      </>}
      {error && <p role="alert" className="party-error">{error}</p>}
    </div>}
  </section>;
}
