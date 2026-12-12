import type { MediaType } from "../types/media";

export const RESUME_MIN_SECONDS = 5;
export const FINISHED_FRACTION = 0.95;
export const MAX_PLAYBACK_SECONDS = 12 * 60 * 60;

export function episodeProgressKey(
  mediaType: MediaType,
  id: number,
  season: number | null,
  episode: number | null,
): string {
  return mediaType === "movie"
    ? `movie:${id}`
    : `tv:${id}:${season ?? 1}:${episode ?? 1}`;
}

export function clampPosition(
  seconds: number,
  durationSeconds: number | null,
): number {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return 0;
  }
  const capped = Math.min(seconds, MAX_PLAYBACK_SECONDS);
  return durationSeconds !== null &&
    Number.isFinite(durationSeconds) &&
    durationSeconds > 0
    ? Math.min(capped, durationSeconds)
    : capped;
}

export function progressFraction(
  positionSeconds: number | undefined | null,
  durationSeconds: number | undefined | null,
): number | null {
  if (
    !positionSeconds ||
    !durationSeconds ||
    !Number.isFinite(positionSeconds) ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds <= 0
  ) {
    return null;
  }
  return Math.min(1, Math.max(0, positionSeconds / durationSeconds));
}

export function isFinishedPosition(
  positionSeconds: number,
  durationSeconds: number | null,
): boolean {
  if (!durationSeconds || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return false;
  }
  // Never count a short clip as complete on its opening frame or skip long finales.
  return positionSeconds >= Math.max(durationSeconds * FINISHED_FRACTION, durationSeconds - 90);
}

export function formatPlaybackTime(totalSeconds: number | null | undefined): string {
  if (
    totalSeconds === null ||
    totalSeconds === undefined ||
    !Number.isFinite(totalSeconds) ||
    totalSeconds < 0
  ) {
    return "0:00";
  }
  const rounded = Math.round(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  const ss = String(seconds).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${ss}`
    : `${minutes}:${ss}`;
}

export function formatTimeLeft(
  positionSeconds: number | undefined | null,
  durationSeconds: number | undefined | null,
): string | null {
  if (
    positionSeconds === undefined ||
    positionSeconds === null ||
    !durationSeconds ||
    durationSeconds <= positionSeconds
  ) {
    return null;
  }
  const leftMinutes = Math.max(1, Math.round((durationSeconds - positionSeconds) / 60));
  if (leftMinutes < 60) {
    return `${leftMinutes} min left`;
  }
  const hours = Math.floor(leftMinutes / 60);
  const minutes = leftMinutes % 60;
  return minutes > 0 ? `${hours} h ${minutes} min left` : `${hours} h left`;
}

export function formatWatchedAgo(lastWatchedAt: number, now: number = Date.now()): string {
  const diffSeconds = Math.floor((now - lastWatchedAt) / 1000);
  if (diffSeconds < 60) {
    return "just now";
  }
  if (diffSeconds < 3600) {
    return `${Math.floor(diffSeconds / 60)} min ago`;
  }
  if (diffSeconds < 86400) {
    const hours = Math.floor(diffSeconds / 3600);
    return `${hours} h ago`;
  }
  const days = Math.floor(diffSeconds / 86400);
  return days === 1 ? "yesterday" : `${days} d ago`;
}

export function applyResumeParam(url: string, positionSeconds: number): string {
  if (!url || !Number.isFinite(positionSeconds) || positionSeconds < RESUME_MIN_SECONDS) {
    return url;
  }
  const start = String(Math.floor(positionSeconds));
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("start", start);
    return parsed.toString();
  } catch {
    return url.includes("?")
      ? `${url}&start=${start}`
      : `${url}?start=${start}`;
  }
}

export type PlaybackEvent = "timeupdate" | "pause" | "seeked" | "ended";

export interface PlayerPositionReport {
  currentTimeSeconds: number;
  durationSeconds: number | null;
  event: PlaybackEvent;
}

function seconds(value: unknown): number | null {
  if (typeof value === "string") {
    const time = value.trim();
    if (/^\d+(?::[0-5]\d){1,2}(?:\.\d+)?$/.test(time)) {
      value = time.split(":").reduce((n, part) => n * 60 + Number(part), 0);
    } else if (/^\d+(?:\.\d+)?$/.test(time)) {
      value = Number(time);
    }
  }
  return typeof value === "number" && Number.isFinite(value) &&
    value >= 0 && value <= MAX_PLAYBACK_SECONDS ? value : null;
}

function unpack(value: unknown): Record<string, unknown> | null {
  for (let i = 0; i < 2 && typeof value === "string"; i++) {
    if (value.length > 65536) return null;
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

// Only inspect playback envelopes. A seek command echo, ad clock or analytics
// timestamp must not be treated as confirmation that the player actually moved.
export function parsePlayerMessage(data: unknown): PlayerPositionReport | null {
  let payload = unpack(data);
  let event: PlaybackEvent = "timeupdate";
  let playback = false;
  let duration: number | null = null;
  for (let depth = 0; payload && depth < 4; depth++) {
    for (const name of [payload.type, payload.event, payload.eventName]) {
      if (typeof name !== "string") continue;
      const tag = name.toLowerCase().replace(/[\s_:.-]/g, "");
      if (/^(ad|advert|seek$|seeking$|seekto|error|analytics|buffer)/.test(tag)) return null;
      if (/^(?:player|video|media|on)?(ended|end|complete|finished)$/.test(tag)) {
        event = "ended";
        playback = true;
      } else if (/^(?:player|video|media|on)?(pause|paused)$/.test(tag)) {
        event = "pause";
        playback = true;
      } else if (/^(?:player|video|media|on)?seeked$/.test(tag)) {
        event = "seeked";
        playback = true;
      } else if (/(?:timeupdate|progress|playback|playing|playerevent)$/.test(tag)) {
        playback = true;
      }
    }
    const reportedDuration = seconds(
      payload.duration ?? payload.durationSeconds ?? payload.totalDuration ??
      payload.mediaDuration ?? payload.videoDuration,
    );
    if (reportedDuration) duration = reportedDuration;
    const current = seconds(
      payload.currentTime ?? payload.current_time ?? payload.currentTimeSeconds ??
      payload.positionSeconds ?? payload.playedSeconds ??
      (playback || duration ? payload.position ?? payload.time ?? payload.seconds : undefined),
    );
    if (current !== null) {
      if (duration && current > duration + 1) return null;
      return { currentTimeSeconds: current, durationSeconds: duration, event };
    }
    payload = unpack(payload.data ?? payload.detail ?? payload.payload ?? payload.info ??
      payload.player ?? payload.progress ?? payload.value);
  }
  return event === "ended" && duration
    ? { currentTimeSeconds: duration, durationSeconds: duration, event }
    : null;
}

export function playerOrigin(src: string): string | null {
  try {
    const url = new URL(src);
    return /^https?:$/.test(url.protocol) ? url.origin : null;
  } catch {
    return null;
  }
}

export function frameReport(
  event: MessageEvent,
  frame: HTMLIFrameElement,
): PlayerPositionReport | null {
  if (!frame.contentWindow || event.source !== frame.contentWindow ||
    event.origin !== playerOrigin(frame.src)) return null;
  return parsePlayerMessage(event.data);
}

export type PositionReporter = (
  positionSeconds: number,
  durationSeconds: number | null,
  event: PlaybackEvent,
) => boolean;

export function observePlayerFrame(
  frame: HTMLIFrameElement,
  resumeSeconds: number,
  report: PositionReporter,
) {
  const origin = playerOrigin(frame.src);
  const target = Math.floor(resumeSeconds);
  let confirmed = false;
  let timers: number[] = [];
  let mediaDocument: Document | null = null;
  let video: HTMLVideoElement | null = null;

  function stopSeeking() {
    for (const timer of timers) window.clearTimeout(timer);
    timers = [];
  }

  function receive(time: number, duration: number | null, event: PlaybackEvent) {
    if (report(time, duration, event)) {
      confirmed = true;
      stopSeeking();
    }
  }

  function onMessage(message: MessageEvent) {
    const data = frameReport(message, frame);
    if (data) receive(data.currentTimeSeconds, data.durationSeconds, data.event);
  }

  function seekNative(element: HTMLVideoElement) {
    if (video === element || element.readyState < 1) return;
    video = element;
    stopSeeking();
    if (!confirmed && target >= RESUME_MIN_SECONDS && target < element.duration) {
      try {
        element.currentTime = target;
      } catch {
        // Some streams are not seekable; retain the saved bookmark.
      }
    }
  }

  const nativeEvents = ["loadedmetadata", "timeupdate", "pause", "seeked", "ended"] as const;
  function onMedia(event: Event) {
    // The iframe owns a different HTMLVideoElement constructor.
    const element = event.target as HTMLVideoElement | null;
    if (element?.tagName !== "VIDEO") return;
    seekNative(element);
    if (event.type === "loadedmetadata" || element !== video) return;
    receive(element.currentTime, seconds(element.duration), event.type as PlaybackEvent);
  }

  function detachMedia() {
    for (const type of nativeEvents) mediaDocument?.removeEventListener(type, onMedia, true);
    video = null;
    mediaDocument = null;
  }

  function onLoad() {
    stopSeeking();
    detachMedia();
    // Only same-origin providers expose their DOM; others opt in via postMessage.
    mediaDocument = frame.contentDocument;
    if (mediaDocument) {
      for (const type of nativeEvents) mediaDocument.addEventListener(type, onMedia, true);
      const element = mediaDocument.querySelector("video");
      if (element) seekNative(element);
    }
    if (!origin || video || confirmed || target < RESUME_MIN_SECONDS) return;
    for (const delay of [400, 1200, 2500, 4500]) {
      timers.push(window.setTimeout(() => {
        const player = frame.contentWindow;
        if (!player || confirmed || !frame.isConnected) return;
        player.postMessage({ event: "seek", time: target }, origin);
        player.postMessage({ type: "seek", currentTime: target }, origin);
        player.postMessage(JSON.stringify({ event: "seek", seekTo: target }), origin);
      }, delay));
    }
  }

  window.addEventListener("message", onMessage);
  frame.addEventListener("load", onLoad);
  return () => {
    window.removeEventListener("message", onMessage);
    frame.removeEventListener("load", onLoad);
    stopSeeking();
    detachMedia();
  };
}
