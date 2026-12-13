import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { useAppStore } from "../store/useAppStore";
import { useProfileStore } from "../store/useProfileStore";
import type { MediaType } from "../types/media";
import {
  clampPosition,
  episodeProgressKey,
  isFinishedPosition,
  MAX_PLAYBACK_SECONDS,
  RESUME_MIN_SECONDS,
} from "../services/watchProgress";
import type { PlaybackEvent } from "../services/watchProgress";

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
  handoffSeconds?: number;
}

interface Snapshot {
  status: "waiting" | "tracking" | "manual" | "finished" | "error";
  savedSeconds: number;
  lastSavedAt: number | null;
}

const SAVE_INTERVAL_MS = 5000;

function validDuration(seconds?: number | null): number | null {
  return seconds && seconds > 0 && seconds <= MAX_PLAYBACK_SECONDS ? seconds : null;
}

// A provider change carries this episode's last position, but never its listeners.
export function createWatchSession(input: WatchProgressInput, profileId: string | null) {
  const { mediaType, id, season, episode, providerId } = input;
  const key = episodeProgressKey(mediaType, id, season, episode);
  const store = useAppStore.getState();
  let ownedEntry = store.episodeProgress[key];
  const saved = ownedEntry ?? store.continueWatching.find(
    (item) => item.id === id && item.mediaType === mediaType &&
      (mediaType === "movie" || ((item.season ?? 1) === season && (item.episode ?? 1) === episode)),
  );
  let duration = validDuration(saved?.durationSeconds);
  const handoff = input.handoffSeconds;
  const handedOff = handoff !== undefined && Number.isFinite(handoff) && handoff >= RESUME_MIN_SECONDS;
  let position = Math.floor(clampPosition(handedOff ? handoff : (saved?.positionSeconds ?? 0), duration));
  const wasFinished = !handedOff && (saved?.finished ?? isFinishedPosition(position, duration));
  const resumeSeconds = wasFinished || position < RESUME_MIN_SECONDS ? 0 : position;
  let guard = resumeSeconds;
  let finished = wasFinished;
  let dirty = false;
  let manual = false;
  let locked = false;
  let meta = input;
  let notify: (() => void) | null = null;
  let snapshot: Snapshot = {
    status: wasFinished ? "finished" : "waiting",
    savedSeconds: position,
    lastSavedAt: null,
  };

  function current() {
    return notify && !locked && profileId && providerId &&
      useProfileStore.getState().activeProfileId === profileId &&
      useAppStore.getState().episodeProgress[key] === ownedEntry;
  }

  function failed() {
    if (snapshot.status !== "error") {
      snapshot = { ...snapshot, status: "error" };
      notify?.();
    }
    return false;
  }

  function flush(force = false): boolean {
    if (!dirty || !current() || !profileId) return false;
    const title = meta.title || saved?.title;
    if (!title) return false;
    const now = Date.now();
    if (!force && snapshot.lastSavedAt !== null && now - snapshot.lastSavedAt < SAVE_INTERVAL_MS) {
      return false;
    }
    try {
      useAppStore.getState().recordProgress({
        profileId, id, mediaType, season, episode, providerId, title,
        posterPath: meta.posterPath,
        backdropPath: meta.backdropPath,
        positionSeconds: position,
        durationSeconds: duration ?? validDuration(meta.durationHintSeconds),
        finished,
      });
    } catch {
      // Zustand updates memory before localStorage; allow a retry after a quota error.
      ownedEntry = useAppStore.getState().episodeProgress[key];
      return failed();
    }
    ownedEntry = useAppStore.getState().episodeProgress[key];
    dirty = false;
    snapshot = {
      status: finished ? "finished" : manual ? "manual" : "tracking",
      savedSeconds: position,
      lastSavedAt: now,
    };
    notify?.();
    return true;
  }

  function reportPosition(
    seconds: number,
    reportedDuration: number | null,
    event: PlaybackEvent = "timeupdate",
  ): boolean {
    if (!current() || document.visibilityState === "hidden" || manual ||
        !Number.isFinite(seconds) || seconds < 1 || seconds > MAX_PLAYBACK_SECONDS) return false;
    // An embed may play from zero before (or instead of) accepting the seek.
    if (seconds < guard - 2) return false;
    guard = 0;
    const nextDuration = validDuration(reportedDuration) ?? duration;
    const next = Math.floor(seconds);
    const nextFinished = event === "ended" ||
      isFinishedPosition(next, nextDuration ?? validDuration(meta.durationHintSeconds));
    if (finished && (nextFinished || snapshot.lastSavedAt !== null || next < RESUME_MIN_SECONDS)) {
      return true;
    }
    dirty ||= next !== position || duration !== nextDuration || nextFinished !== finished ||
      snapshot.lastSavedAt === null;
    duration = nextDuration;
    position = next;
    const changed = finished !== nextFinished;
    finished = nextFinished;
    flush(changed || event !== "timeupdate");
    return true;
  }

  function saveBookmark(seconds: number): boolean {
    const limit = duration ?? validDuration(meta.durationHintSeconds) ?? MAX_PLAYBACK_SECONDS;
    if (!current() || !Number.isFinite(seconds) || seconds < RESUME_MIN_SECONDS ||
        seconds > limit || !(meta.title || saved?.title)) return false;
    position = Math.floor(seconds);
    manual = dirty = true;
    // An explicit bookmark during the credits is still a request to return there.
    finished = position === limit;
    return flush(true);
  }

  function clear(): boolean {
    if (!current()) return false;
    try {
      useAppStore.getState().clearEpisodeProgress(id, mediaType, season, episode);
    } catch {
      ownedEntry = useAppStore.getState().episodeProgress[key];
      return failed();
    }
    locked = true;
    return true;
  }

  function subscribe(listener: () => void) {
    notify = listener;
    const save = () => flush(true);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") save();
    };
    const timer = window.setInterval(() => flush(), SAVE_INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", save);
    window.addEventListener("beforeunload", save);
    return () => {
      save();
      notify = null;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", save);
      window.removeEventListener("beforeunload", save);
    };
  }

  return {
    resumeSeconds,
    providerId: saved?.providerId ?? null,
    subscribe,
    getSnapshot: () => snapshot,
    getCurrentPosition: () => finished ? 0 : position,
    updateMetadata: (next: WatchProgressInput) => {
      meta = next;
      if (dirty && !snapshot.lastSavedAt) flush();
    },
    flush,
    clear,
    reportPosition,
    saveBookmark,
  };
}

export function useWatchProgressTracking(input: WatchProgressInput) {
  const profileId = useProfileStore((state) => state.activeProfileId);
  const [restartNonce, setRestartNonce] = useState(0);
  const [clearRequest, setClearRequest] = useState<{ key: string; nonce: number } | null>(null);
  const { mediaType, id, season, episode, providerId } = input;
  const key = episodeProgressKey(mediaType, id, season, episode);
  const sessionKey = JSON.stringify([profileId, key, providerId, restartNonce]);
  const cleared = clearRequest?.key === key && clearRequest.nonce === restartNonce;
  const sessionInput = cleared ? { ...input, handoffSeconds: undefined } : input;
  // Metadata can arrive later. Only a different episode, profile, provider or reload starts a frame.
  const [frame, setFrame] = useState(() => ({ key: sessionKey, session: createWatchSession(sessionInput, profileId) }));
  let session = frame.session;
  if (frame.key !== sessionKey) {
    session = createWatchSession(sessionInput, profileId);
    setFrame({ key: sessionKey, session });
  }
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
  useLayoutEffect(() => session.updateMetadata(input), [session, input]);

  return {
    ...snapshot,
    sessionKey,
    resumeSeconds: session.resumeSeconds,
    resumeInfo: {
      seconds: session.resumeSeconds,
      finished: snapshot.status === "finished",
      providerId: session.providerId,
    },
    restartNonce,
    restartFromBeginning: () => {
      if (!session.clear()) return false;
      setClearRequest({ key, nonce: restartNonce + 1 });
      setRestartNonce((n) => n + 1);
      return true;
    },
    reload: () => {
      session.flush(true);
      setRestartNonce((n) => n + 1);
    },
    reportPosition: session.reportPosition,
    saveBookmark: session.saveBookmark,
    flush: session.flush,
    getCurrentPosition: session.getCurrentPosition,
  };
}
