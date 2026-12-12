import type { MediaType } from "../types/media";

// Pure helpers for saved playback position. Cross-origin embeds cannot be
// read directly, so position comes from two honest sources: the viewing
// session clock (estimate) and embed postMessages when a server sends them
// (reported). Resume is passed back with a `start` query param, which
// supporting servers honor and the rest ignore.

export const RESUME_MIN_SECONDS = 15;
export const FINISHED_FRACTION = 0.95;
const MAX_PLAYBACK_SECONDS = 12 * 60 * 60;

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
  if (!durationSeconds || durationSeconds <= 0) {
    return false;
  }
  return (
    positionSeconds >= durationSeconds * FINISHED_FRACTION ||
    durationSeconds - positionSeconds <= 45
  );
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
    if (!parsed.searchParams.has("start")) {
      parsed.searchParams.set("start", start);
    }
    return parsed.toString();
  } catch {
    return url.includes("?")
      ? `${url}&start=${start}`
      : `${url}?start=${start}`;
  }
}

export interface PlayerPositionReport {
  currentTimeSeconds: number;
  durationSeconds: number | null;
}

const CURRENT_TIME_KEYS = [
  "currentTime",
  "current_time",
  "currentTimeSeconds",
  "position",
  "positionSeconds",
  "time",
  "seconds",
  "played",
] as const;

const DURATION_KEYS = [
  "duration",
  "durationSeconds",
  "totalDuration",
  "mediaDuration",
  "videoDuration",
  "length",
] as const;

function numericValue(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") {
      return null;
    }
    const asNumber = Number(trimmed);
    if (Number.isFinite(asNumber)) {
      return asNumber;
    }
    // "MM:SS" or "HH:MM:SS" clock strings some embeds send
    const parts = trimmed.split(":");
    if (
      (parts.length === 2 || parts.length === 3) &&
      parts.every((part) => /^\d+$/.test(part))
    ) {
      return parts.reduce((total, part) => total * 60 + Number(part), 0);
    }
  }
  return null;
}

function findKeyValue(
  root: unknown,
  keys: readonly string[],
): number | null {
  const queue: Array<{ value: unknown; depth: number }> = [{ value: root, depth: 0 }];
  let visited = 0;
  while (queue.length > 0 && visited < 60) {
    const { value, depth } = queue.shift()!;
    visited += 1;
    if (value === null || typeof value !== "object") {
      continue;
    }
    if (Array.isArray(value)) {
      if (depth < 3) {
        for (const item of value) {
          queue.push({ value: item, depth: depth + 1 });
        }
      }
      continue;
    }
    const record = value as Record<string, unknown>;
    for (const key of keys) {
      if (key in record) {
        const parsed = numericValue(record[key]);
        if (parsed !== null) {
          return parsed;
        }
      }
    }
    if (depth < 3) {
      for (const nested of Object.values(record)) {
        if (nested !== null && typeof nested === "object") {
          queue.push({ value: nested, depth: depth + 1 });
        }
      }
    }
  }
  return null;
}

// Embeds that report progress post a message from the player iframe. Every
// provider shapes it differently, so accept the common field names at any
// nesting depth and reject values that cannot be a playback position.
export function parsePlayerMessage(data: unknown): PlayerPositionReport | null {
  let root: unknown = data;
  if (typeof root === "string") {
    try {
      root = JSON.parse(root) as unknown;
    } catch {
      return null;
    }
    if (typeof root === "string") {
      try {
        root = JSON.parse(root) as unknown;
      } catch {
        return null;
      }
    }
  }
  if (root === null || typeof root !== "object") {
    return null;
  }
  const current = findKeyValue(root, CURRENT_TIME_KEYS);
  if (
    current === null ||
    current < 0 ||
    current > MAX_PLAYBACK_SECONDS ||
    // epoch timestamps and other large numbers land here
    current > 100000
  ) {
    return null;
  }
  const rawDuration = findKeyValue(root, DURATION_KEYS);
  const duration =
    rawDuration !== null &&
    rawDuration > 0 &&
    rawDuration <= MAX_PLAYBACK_SECONDS &&
    rawDuration >= current * 0.8
      ? rawDuration
      : null;
  return { currentTimeSeconds: current, durationSeconds: duration };
}
