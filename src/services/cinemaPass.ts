import type { ContinueWatchingEntry, EpisodeProgressEntry, WatchlistEntry } from "../types/media";
import { DEFAULT_CINEMA, readCinema, type Cinema } from "../store/cinema";
import { PROFILE_COLORS, useProfileStore, type Profile } from "../store/useProfileStore";
import { MAX_EPISODE_PROGRESS_ENTRIES, useAppStore } from "../store/useAppStore";
import { readTaste } from "../store/taste";
import { switchProfile } from "./profileStorage";
import { episodeProgressKey, MAX_PLAYBACK_SECONDS } from "./watchProgress";

type Library = {
  watchlist: WatchlistEntry[];
  continueWatching: ContinueWatchingEntry[];
  episodeProgress: Record<string, EpisodeProgressEntry>;
  cinema: Cinema;
};

export interface CinemaPass extends Library {
  profile: Pick<Profile, "name" | "color">;
  created: number;
}

const MAX_BYTES = 3 * 1024 * 1024;
export const MAX_CODE = 4_200_000;
const HEADER = "CX1.";
const encoder = new TextEncoder();
const invalid = "The pass is incomplete or not supported. Make a fresh pass on the original device.";

function check(value: unknown): asserts value {
  if (!value) throw new Error(invalid);
}

function text(value: string, limit: number, empty = false) {
  check(typeof value === "string" && value.length <= limit && (empty || value.trim().length));
  return value;
}

function number(value: number, min: number, max = Number.MAX_SAFE_INTEGER) {
  check(Number.isSafeInteger(value) && value >= min && value <= max);
  return value;
}

function path(value: string | null) {
  check(value === null || (typeof value === "string" && /^\/[\w.-]{1,240}\.(jpg|jpeg|png|webp)$/i.test(value)));
  return value;
}

function identity({ id, title, mediaType }: WatchlistEntry | EpisodeProgressEntry | ContinueWatchingEntry) {
  check(mediaType === "movie" || mediaType === "tv");
  return { id: number(id, 1), mediaType, title: text(title, 1024) };
}

function progress(row: EpisodeProgressEntry | ContinueWatchingEntry): EpisodeProgressEntry {
  const { mediaType } = row;
  const duration = row.durationSeconds ?? null;
  const position = row.positionSeconds ?? 0;
  check(Number.isFinite(position) && position >= 0 && position <= MAX_PLAYBACK_SECONDS);
  check(duration === null || (Number.isFinite(duration) && duration > 0 && duration <= MAX_PLAYBACK_SECONDS));
  check(typeof (row.finished ?? false) === "boolean");
  return {
    ...identity(row),
    season: mediaType === "tv" ? number(row.season ?? 1, 0, 99999) : null,
    episode: mediaType === "tv" ? number(row.episode ?? 1, 1, 999999) : null,
    durationSeconds: duration, positionSeconds: position,
    finished: row.finished ?? false, providerId: null,
    lastWatchedAt: number(row.lastWatchedAt, 0),
  };
}

const titleKey = (entry: { id: number; mediaType: string }) => entry.mediaType + ":" + entry.id;
const timeKey = (e: ContinueWatchingEntry | EpisodeProgressEntry) =>
  episodeProgressKey(e.mediaType, e.id, e.season, e.episode);

// Rebuild each field on both sides of the transfer. Never spread an imported object into a store.
function portable(pass: CinemaPass): CinemaPass {
  check(pass && pass.profile && Array.isArray(pass.watchlist) && Array.isArray(pass.continueWatching));
  check(pass.watchlist.length <= 10000 && pass.continueWatching.length <= 10000);
  check(pass.episodeProgress && typeof pass.episodeProgress === "object" && !Array.isArray(pass.episodeProgress));
  check(PROFILE_COLORS.some((c) => c.id === pass.profile.color));
  const cinema = readCinema(pass.cinema);
  check(cinema);
  const watchlist = pass.watchlist.map((row) => {
    check(Number.isFinite(row.voteAverage) && row.voteAverage >= 0 && row.voteAverage <= 10);
    return {
      ...identity(row), overview: text(row.overview ?? "", 32768, true),
      posterPath: path(row.posterPath), backdropPath: path(row.backdropPath),
      voteAverage: row.voteAverage, releaseYear: row.releaseYear === null ? null : number(row.releaseYear, 0, 9999),
      addedAt: number(row.addedAt, 0),
    };
  });
  const continueWatching = pass.continueWatching.map((row) => ({
    ...progress(row), posterPath: path(row.posterPath), backdropPath: path(row.backdropPath),
  }));
  const watched = new Set(continueWatching.map(titleKey));
  check(watched.size === continueWatching.length && new Set(watchlist.map(titleKey)).size === watchlist.length);
  const episodeProgress: Library["episodeProgress"] = {};
  for (const [key, value] of Object.entries(pass.episodeProgress)) {
    const row = progress(value);
    check(timeKey(row) === key && watched.has(titleKey(row)));
    episodeProgress[key] = row;
  }
  check(Object.keys(episodeProgress).length <= MAX_EPISODE_PROGRESS_ENTRIES);
  return {
    created: number(pass.created, 0, 8_640_000_000_000_000),
    profile: { name: text(pass.profile.name, 120).trim(), color: pass.profile.color },
    cinema, watchlist, continueWatching, episodeProgress,
  };
}

export function snapshot(): CinemaPass {
  const { profiles, activeProfileId } = useProfileStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  check(profile);
  const { cinema, watchlist, continueWatching, episodeProgress } = useAppStore.getState();
  return portable({ profile, created: Date.now(), cinema, watchlist, continueWatching, episodeProgress });
}

async function derive(code: string, salt: Uint8Array<ArrayBuffer>) {
  if (!crypto.subtle) throw new Error("Open Cryonex over HTTPS or localhost to use encrypted passes.");
  if (code.trim().length < 12 || code.length > 128) throw new Error("Use a private code of 12 to 128 characters.");
  const secret = await crypto.subtle.importKey("raw", encoder.encode(code.trim().normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt }, secret,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}

async function gzip(input: Uint8Array<ArrayBuffer>, decode: boolean) {
  const stream = decode ? new DecompressionStream("gzip") : new CompressionStream("gzip");
  const reader = new Blob([input]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new Error("This profile is too large for a pass.");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let i = 0;
  for (const chunk of chunks) {
    out.set(chunk, i);
    i += chunk.length;
  }
  return out;
}

export async function sealPass(data: CinemaPass, code: string): Promise<string> {
  const raw = encoder.encode(JSON.stringify(portable(data)));
  if (raw.length > MAX_BYTES) throw new Error("This profile is too large for a pass.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(code, salt);
  const packed = typeof CompressionStream !== "undefined" && typeof DecompressionStream !== "undefined";
  const flag = packed ? "G" : "J";
  const payload = packed ? await gzip(raw, false) : raw;
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encoder.encode(HEADER + flag) }, key, payload,
  );
  const bytes = new Uint8Array(28 + encrypted.byteLength);
  bytes.set(salt);
  bytes.set(iv, 16);
  bytes.set(new Uint8Array(encrypted), 28);
  let encoded = "";
  for (let i = 0; i < bytes.length; i += 16384) {
    encoded += String.fromCharCode(...bytes.subarray(i, i + 16384));
  }
  return HEADER + flag + btoa(encoded);
}

export async function openPass(input: string, code: string): Promise<CinemaPass> {
  check(input.length <= MAX_CODE);
  const clean = input.replace(/\s/g, "");
  check(clean.startsWith(HEADER) && clean.length >= 65 && ["G", "J"].includes(clean[4]));
  const body = clean.slice(5);
  check(/^[A-Za-z0-9+/]+={0,2}$/.test(body) && body.length % 4 === 0);
  const binary = atob(body);
  check(btoa(binary) === body);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const key = await derive(code, bytes.slice(0, 16));
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt({
      name: "AES-GCM", iv: bytes.slice(16, 28), additionalData: encoder.encode(clean.slice(0, 5)),
    }, key, bytes.subarray(28));
  } catch {
    throw new Error("This code didn’t unlock the pass. Check the code and try again.");
  }
  check(plain.byteLength <= MAX_BYTES);
  if (clean[4] === "G" && typeof DecompressionStream === "undefined") {
    throw new Error("Open this compressed pass in a newer browser.");
  }
  try {
    const raw = new Uint8Array(plain);
    return portable(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(
      clean[4] === "G" ? await gzip(raw, true) : raw,
    )));
  } catch {
    throw new Error(invalid);
  }
}

export function mergeLibrary(local: Library, pass: CinemaPass, usePreferences: boolean): Library {
  const saved = new Map(local.watchlist.map((e) => [titleKey(e), e]));
  for (const row of pass.watchlist) {
    if (!saved.has(titleKey(row))) saved.set(titleKey(row), row);
  }
  const queue = new Map(local.continueWatching.map((e) => [titleKey(e), e]));
  for (const row of pass.continueWatching) {
    const previous = queue.get(titleKey(row));
    if (!previous || row.lastWatchedAt > previous.lastWatchedAt) queue.set(titleKey(row), row);
  }
  const times = { ...local.episodeProgress };
  for (const [key, row] of Object.entries(pass.episodeProgress)) {
    if (!times[key] || row.lastWatchedAt > times[key].lastWatchedAt) times[key] = row;
  }
  if (Object.keys(times).length > MAX_EPISODE_PROGRESS_ENTRIES) {
    throw new Error("Merging would drop older saved times. Import as a new profile instead.");
  }
  const continueWatching = [...queue.values()].map((row) => {
    const time = times[timeKey(row)];
    if (!time || time.lastWatchedAt <= row.lastWatchedAt) return row;
    // An explicit restart resets an episode without promoting it to the front.
    return { ...row, ...time, lastWatchedAt: row.lastWatchedAt };
  });
  return {
    watchlist: [...saved.values()].sort((a, b) => b.addedAt - a.addedAt),
    continueWatching: continueWatching.sort((a, b) => b.lastWatchedAt - a.lastWatchedAt),
    episodeProgress: times, cinema: usePreferences ? pass.cinema : local.cinema,
  };
}

export function acceptPass(data: CinemaPass, targetId: string | null, preferences = false) {
  const pass = portable(data);
  const { profiles, activeProfileId } = useProfileStore.getState();
  if (targetId && (targetId !== activeProfileId || !profiles.some((p) => p.id === targetId))) {
    throw new Error("The active profile changed. Open the pass again.");
  }
  const current = targetId ? useAppStore.getState() : useAppStore.getInitialState();
  const merged = mergeLibrary(current, pass, preferences || !targetId);
  const id = targetId ?? crypto.randomUUID();
  const key = "cryonex-store::" + id;
  const record = { ...merged, taste: current.taste, providers: current.providers, activeProviderId: current.activeProviderId };
  const profile = { ...pass.profile, id };
  let suffix = 2;
  while (profiles.some((p) => p.name === profile.name)) {
    profile.name = pass.profile.name.slice(0, 110) + " (" + suffix++ + ")";
  }

  // Stage the complete, namespaced record before changing any in-memory state.
  const version = useAppStore.persist.getOptions().version;
  const profileKey = "cryonex-profiles";
  const before = localStorage.getItem(key);
  const beforeProfiles = localStorage.getItem(profileKey);
  const stored = JSON.parse(beforeProfiles ?? "null")?.state;
  const changed = "This library changed in another tab. Reload before importing.";
  if (stored && (JSON.stringify(stored.profiles) !== JSON.stringify(profiles) ||
      stored.activeProfileId !== activeProfileId)) throw new Error(changed);
  if (targetId && before) {
    const disk = JSON.parse(before).state;
    if (JSON.stringify(readTaste(disk.taste)) !== JSON.stringify(current.taste)) throw new Error(changed);
    for (const field of ["watchlist", "continueWatching", "episodeProgress", "providers", "activeProviderId", "cinema"] as const) {
      const value = field === "cinema" ? readCinema(disk[field]) ?? DEFAULT_CINEMA : disk[field];
      if (JSON.stringify(value) !== JSON.stringify(current[field])) throw new Error(changed);
    }
  }
  const searchKey = "cryonex-search-history::" + id;
  try {
    localStorage.setItem(key, JSON.stringify({ state: record, version }));
    if (targetId) {
      void useAppStore.persist.rehydrate();
    } else {
      // Reserve space for a blank search history before registering the profile.
      localStorage.setItem(searchKey, JSON.stringify({ state: { recent: [] }, version: 0 }));
      const state = { profiles: [...profiles, profile], activeProfileId: id };
      localStorage.setItem(profileKey, JSON.stringify({ state, version: useProfileStore.persist.getOptions().version }));
      void useProfileStore.persist.rehydrate();
      switchProfile(id);
    }
  } catch {
    if (before === null) localStorage.removeItem(key);
    else if (localStorage.getItem(key) !== before) localStorage.setItem(key, before);
    if (!targetId) localStorage.removeItem(searchKey);
    if (!targetId && localStorage.getItem(profileKey) !== beforeProfiles) {
      if (beforeProfiles === null) localStorage.removeItem(profileKey);
      else localStorage.setItem(profileKey, beforeProfiles);
      useProfileStore.setState({ profiles, activeProfileId, pickerOpen: true });
      if (activeProfileId) switchProfile(activeProfileId);
      else useAppStore.setState(useAppStore.getInitialState(), true);
    }
    throw new Error("Couldn’t save here. Check available browser storage and try again.");
  }
  return id;
}
