import { useCallback, useEffect, useRef, useState } from "react";
import { useAppStore } from "../store/useAppStore";
import type { EpisodeProgressEntry } from "../types/media";
import type { MediaType } from "../types/media";
import {
  clampPosition,
  episodeProgressKey,
  isFinishedPosition,
} from "../services/watchProgress";

export interface WatchProgressInput {
  mediaType: MediaType;
  id: number;
  season: number | null;
  episode: number | null;
  title: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  providerId: string | null;
  durationHintSeconds: number | null;
}

interface SessionMeta {
  key: string;
  id: number;
  mediaType: MediaType;
  season: number | null;
  episode: number | null;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  providerId: string;
  durationHintSeconds: number | null;
}

interface Session {
  meta: SessionMeta;
  baseSeconds: number;
  startedAtMs: number;
  lastSavedSeconds: number;
  lastSavedFinished: boolean;
}

interface AppliedResume {
  sessionKey: string;
  seconds: number;
  finished: boolean;
  providerId: string | null;
  nonce: number;
}

const SAVE_INTERVAL_MS = 5000;
const SAVE_MIN_DELTA_SECONDS = 5;

function seedProgress(
  mediaType: MediaType,
  id: number,
  season: number | null,
  episode: number | null,
): EpisodeProgressEntry | null {
  const state = useAppStore.getState();
  const key = episodeProgressKey(mediaType, id, season, episode);
  const saved = state.episodeProgress[key];
  if (saved) {
    return saved;
  }
  const entry = state.continueWatching.find(
    (item) =>
      item.id === id &&
      item.mediaType === mediaType &&
      item.season === season &&
      item.episode === episode,
  );
  if (!entry) {
    return null;
  }
  return {
    id: entry.id,
    mediaType: entry.mediaType,
    title: entry.title,
    season: entry.season,
    episode: entry.episode,
    positionSeconds: entry.positionSeconds ?? 0,
    durationSeconds: entry.durationSeconds ?? null,
    providerId: entry.providerId ?? null,
    finished: entry.finished ?? false,
    lastWatchedAt: entry.lastWatchedAt,
  };
}

// Tracks one viewing session per episode and server. Position advances with
// the session clock and resets to the embed's own reported time whenever a
// report arrives, so servers that post progress stay exact and the rest
// stay a close estimate. Switching server or episode flushes the old
// session first, then seeds the new one from the saved position, which is
// what carries resume time across servers.
export function useWatchProgressTracking(input: WatchProgressInput) {
  const { mediaType, id, season, episode, providerId } = input;
  const key = episodeProgressKey(mediaType, id, season, episode);
  const sessionKey = `${key}::${providerId ?? "none"}`;

  const clearEpisodeProgress = useAppStore(
    (state) => state.clearEpisodeProgress,
  );

  const [applied, setApplied] = useState<AppliedResume>(() => {
    const saved = seedProgress(mediaType, id, season, episode);
    return {
      sessionKey,
      seconds: saved && !saved.finished ? (saved.positionSeconds ?? 0) : 0,
      finished: saved?.finished ?? false,
      providerId: saved?.providerId ?? null,
      nonce: 0,
    };
  });
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [restartNonce, setRestartNonce] = useState(0);

  const sessionRef = useRef<Session | null>(null);
  const inputRef = useRef(input);
  inputRef.current = input;

  const computePosition = useCallback((session: Session, now: number) => {
    const duration =
      session.meta.durationHintSeconds ??
      seedProgress(
        session.meta.mediaType,
        session.meta.id,
        session.meta.season,
        session.meta.episode,
      )?.durationSeconds ??
      null;
    const elapsed = Math.max(0, (now - session.startedAtMs) / 1000);
    const position = clampPosition(session.baseSeconds + elapsed, duration);
    return { position, duration, finished: isFinishedPosition(position, duration) };
  }, []);

  const flush = useCallback(
    (force = false) => {
      const session = sessionRef.current;
      if (!session) {
        return;
      }
      const { position, duration, finished } = computePosition(session, Date.now());
      const moved = Math.abs(position - session.lastSavedSeconds) >= SAVE_MIN_DELTA_SECONDS;
      if (!force && !moved && finished === session.lastSavedFinished) {
        return;
      }
      session.lastSavedSeconds = position;
      session.lastSavedFinished = finished;
      useAppStore.getState().recordProgress({
        id: session.meta.id,
        mediaType: session.meta.mediaType,
        title: session.meta.title,
        posterPath: session.meta.posterPath,
        backdropPath: session.meta.backdropPath,
        season: session.meta.season,
        episode: session.meta.episode,
        positionSeconds: Math.floor(position),
        durationSeconds: duration,
        providerId: session.meta.providerId,
        finished,
      });
      setLastSavedAt(Date.now());
    },
    [computePosition],
  );

  const getCurrentPosition = useCallback(() => {
    const session = sessionRef.current;
    if (!session) {
      return applied.seconds;
    }
    return computePosition(session, Date.now()).position;
  }, [applied.seconds, computePosition]);

  // Keep the live duration hint (episode runtime, then reported duration)
  // flowing into the active session without resetting its clock.
  useEffect(() => {
    const session = sessionRef.current;
    if (session && session.meta.key === key && input.durationHintSeconds) {
      session.meta.durationHintSeconds = input.durationHintSeconds;
    }
  }, [key, input.durationHintSeconds]);

  useEffect(() => {
    if (!input.title || !providerId) {
      return;
    }
    const saved = seedProgress(mediaType, id, season, episode);
    const baseSeconds =
      saved && !saved.finished ? clampPosition(saved.positionSeconds ?? 0, saved.durationSeconds) : 0;
    const meta: SessionMeta = {
      key,
      id,
      mediaType,
      season,
      episode,
      title: input.title,
      posterPath: input.posterPath,
      backdropPath: input.backdropPath,
      providerId,
      durationHintSeconds: input.durationHintSeconds,
    };
    sessionRef.current = {
      meta,
      baseSeconds,
      startedAtMs: Date.now(),
      lastSavedSeconds: baseSeconds,
      lastSavedFinished: saved?.finished ?? false,
    };
    setApplied({
      sessionKey,
      seconds: baseSeconds,
      finished: saved?.finished ?? false,
      providerId: saved?.providerId ?? null,
      nonce: 0,
    });
    flush(true);
    return () => {
      flush(true);
      sessionRef.current = null;
    };
    // input.title gates the session: tracking starts once details land.
    // A later title change for the same episode only refreshes meta above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey, input.title]);

  useEffect(() => {
    const timer = window.setInterval(() => flush(), SAVE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [flush]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        flush(true);
      }
    };
    const onPageHide = () => flush(true);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onPageHide);
    };
  }, [flush]);

  const reportPosition = useCallback(
    (positionSeconds: number, durationSeconds: number | null) => {
      const session = sessionRef.current;
      if (!session) {
        return;
      }
      const duration = durationSeconds ?? session.meta.durationHintSeconds;
      session.baseSeconds = clampPosition(positionSeconds, duration);
      session.startedAtMs = Date.now();
      if (durationSeconds) {
        session.meta.durationHintSeconds = durationSeconds;
      }
      flush();
    },
    [flush],
  );

  const restartFromBeginning = useCallback(() => {
    clearEpisodeProgress(id, mediaType, season, episode);
    const session = sessionRef.current;
    if (session && session.meta.key === key) {
      session.baseSeconds = 0;
      session.startedAtMs = Date.now();
      session.lastSavedSeconds = 0;
      session.lastSavedFinished = false;
    }
    setApplied((current) => ({
      sessionKey,
      seconds: 0,
      finished: false,
      providerId: current.providerId,
      nonce: current.nonce + 1,
    }));
    setRestartNonce((nonce) => nonce + 1);
  }, [clearEpisodeProgress, id, mediaType, season, episode, key, sessionKey]);

  const resumeForSession =
    applied.sessionKey === sessionKey
      ? { seconds: applied.seconds, finished: applied.finished, providerId: applied.providerId }
      : null;

  return {
    sessionKey,
    resumeSeconds: resumeForSession?.seconds ?? 0,
    resumeInfo: resumeForSession,
    restartNonce,
    restartFromBeginning,
    reportPosition,
    flush,
    getCurrentPosition,
    lastSavedAt,
  };
}
