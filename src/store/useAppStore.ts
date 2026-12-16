import { DEFAULT_CINEMA, readCinema, type Cinema } from "./cinema";
import { create } from "zustand";
import { EMPTY_TASTE, readTaste, updateTaste, type Taste } from "./taste";
import { useProfileStore } from "./useProfileStore";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  getItem,
  removeItem,
  setItem,
} from "../services/profileStorage";
import type {
  ContinueWatchingEntry,
  EpisodeProgressEntry,
  MediaItem,
  MediaType,
  StreamProvider,
  WatchlistEntry,
} from "../types/media";
import {
  episodeProgressKey,
  isFinishedPosition,
  MAX_PLAYBACK_SECONDS,
} from "../services/watchProgress";

export interface RecordProgressInput {
  profileId: string;
  id: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  season: number | null;
  episode: number | null;
  positionSeconds: number;
  durationSeconds?: number | null;
  providerId?: string | null;
  finished?: boolean;
}

interface AppState {
  taste: Taste;
  setTaste: (item: MediaItem, vote: keyof Taste | null) => void;
  watchlist: WatchlistEntry[];
  continueWatching: ContinueWatchingEntry[];
  episodeProgress: Record<string, EpisodeProgressEntry>;
  providers: StreamProvider[];
  activeProviderId: string;
  cinema: Cinema;
  setCinema: (patch: Partial<Cinema>) => void;
  cinemaDim: boolean;
  isInWatchlist: (id: number, mediaType: MediaType) => boolean;
  toggleWatchlist: (entry: Omit<WatchlistEntry, "addedAt">) => void;
  removeFromWatchlist: (id: number, mediaType: MediaType) => void;
  recordWatch: (entry: Omit<ContinueWatchingEntry, "lastWatchedAt">) => void;
  recordProgress: (entry: RecordProgressInput) => void;
  clearEpisodeProgress: (
    id: number,
    mediaType: MediaType,
    season: number | null,
    episode: number | null,
  ) => void;
  removeFromContinueWatching: (id: number, mediaType: MediaType) => void;
  addProvider: (p: StreamProvider) => void;
  updateProvider: (id: string, patch: Partial<StreamProvider>) => void;
  removeProvider: (id: string) => void;
  toggleProviderEnabled: (id: string) => void;
  moveProvider: (id: string, direction: -1 | 1) => void;
  resetProviders: () => void;
  setActiveProvider: (id: string) => void;
  toggleCinemaDim: () => void;
}

// Pinned in the server picker and cycle order, independent of a viewer’s explicit choice.
export const PRIMARY_PROVIDER_IDS = ["cinemaos"] as const;

export function isPrimaryProvider(id: string): boolean {
  return PRIMARY_PROVIDER_IDS.some((primary) => primary === id);
}

export const DEFAULT_PROVIDERS: StreamProvider[] = [
  {
    id: "cinemaos",
    name: "CinemaOS",
    badge: "Primary",
    movieTemplate: "https://cinemaos.tech/player/{id}",
    tvTemplate: "https://cinemaos.tech/player/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "vidrift",
    name: "VidRift",
    badge: null,
    movieTemplate: "https://embed.vidrift.net/embed/movie/{id}",
    tvTemplate:
      "https://embed.vidrift.net/embed/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "mapple",
    name: "Mapple",
    badge: null,
    movieTemplate: "https://mapple.fun/watch/movie/{id}",
    tvTemplate: "https://mapple.fun/watch/tv/{id}-{season}-{episode}",
    enabled: true,
  },
  {
    id: "vidzee",
    name: "Vidzee",
    badge: "Fast",
    movieTemplate: "https://player.vidzee.wtf/embed/movie/{id}",
    tvTemplate: "https://player.vidzee.wtf/embed/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "peachify",
    name: "Peachify",
    badge: "Fast",
    movieTemplate: "https://peachify.net/movie/{id}",
    tvTemplate: "https://peachify.net/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "vidora",
    name: "Vidora",
    badge: "Backup",
    movieTemplate: "https://vidora.su/movie/{id}",
    tvTemplate: "https://vidora.su/tv/{id}/{season}/{episode}",
    enabled: false,
  },
  {
    id: "ythd",
    name: "YTHD",
    badge: "Backup",
    movieTemplate: "https://ythd.org/embed/{id}",
    tvTemplate: "https://ythd.org/embed/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "vidsrc",
    name: "VidSrc",
    badge: "Backup",
    movieTemplate: "https://vidsrc.to/embed/movie/{id}",
    tvTemplate: "https://vidsrc.to/embed/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "vidlink",
    name: "VidLink",
    badge: "4K",
    movieTemplate: "https://vidlink.pro/movie/{id}",
    tvTemplate: "https://vidlink.pro/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "vidsrc-net",
    name: "VidSrc.net",
    badge: "Backup",
    movieTemplate: "https://vidsrc.net/embed/movie?tmdb={id}",
    tvTemplate:
      "https://vidsrc.net/embed/tv?tmdb={id}&season={season}&episode={episode}",
    enabled: true,
  },
  {
    id: "2embed",
    name: "2Embed",
    badge: "Backup",
    movieTemplate: "https://www.2embed.cc/embed/{id}",
    tvTemplate: "https://www.2embed.cc/embedtv/{id}&s={season}&e={episode}",
    enabled: true,
  },
  {
    id: "vidfast",
    name: "VidFast",
    badge: "4K",
    movieTemplate: "https://vidfast.vc/movie/{id}",
    tvTemplate: "https://vidfast.vc/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "vidsrc-me",
    name: "VidSrc.me",
    badge: "Backup",
    movieTemplate: "https://vidsrc.me/embed/movie?tmdb={id}",
    tvTemplate:
      "https://vidsrc.me/embed/tv?tmdb={id}&season={season}&episode={episode}",
    enabled: true,
  },
  {
    id: "vidprime",
    name: "VidPrime",
    badge: "Backup",
    movieTemplate: "https://vidsrc.pm/embed/movie/{id}",
    tvTemplate: "https://vidsrc.pm/embed/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "vixsrc",
    name: "VixSrc",
    badge: "Backup",
    movieTemplate: "https://vixsrc.to/movie/{id}",
    tvTemplate: "https://vixsrc.to/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "vidrock",
    name: "VidRock",
    badge: "Backup",
    movieTemplate: "https://vidrock.net/movie/{id}",
    tvTemplate: "https://vidrock.net/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "multiembed",
    name: "MultiEmbed",
    badge: "Backup",
    movieTemplate: "https://multiembed.mov/?video_id={id}",
    tvTemplate:
      "https://multiembed.mov/?video_id={id}&tmdb=1&s={season}&e={episode}",
    enabled: true,
  },
  {
    id: "vcr",
    name: "2Embed VCR",
    badge: "Backup",
    movieTemplate: "https://streamsrcs.2embed.cc/vcr?tmdb={id}",
    tvTemplate:
      "https://streamsrcs.2embed.cc/vcr?tmdb={id}&season={season}&episode={episode}",
    enabled: true,
  },
  {
    id: "vidjoy",
    name: "VidJoy",
    badge: "Backup",
    movieTemplate: "https://vidjoy.pro/embed/movie/{id}",
    tvTemplate: "https://vidjoy.pro/embed/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "vidsrc-app",
    name: "VidSrc.app",
    badge: "Backup",
    movieTemplate: "https://vidsrc.app/embed/movie/{id}",
    tvTemplate: "https://vidsrc.app/embed/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "vidsrc-buzz",
    name: "VidSrc.buzz",
    badge: "Backup",
    movieTemplate: "https://vidsrc.buzz/embed/movie/{id}",
    tvTemplate: "https://vidsrc.buzz/embed/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "vidhub",
    name: "VidHub",
    badge: "Backup",
    movieTemplate: "https://vidhub.icu/movie/{id}",
    tvTemplate: "https://vidhub.icu/tv/{id}/{season}/{episode}",
    enabled: false,
  },
  {
    id: "vidsrc-su",
    name: "VidSrc.su",
    badge: "Backup",
    movieTemplate: "https://vidsrc.su/embed/movie/{id}",
    tvTemplate: "https://vidsrc.su/embed/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "spencerdevs",
    name: "SpencerDevs",
    badge: "Fast",
    movieTemplate: "https://spencerdevs.xyz/movie/{id}",
    tvTemplate: "https://spencerdevs.xyz/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "vidnest",
    name: "VidNest",
    badge: "Fast",
    movieTemplate: "https://vidnest.fun/movie/{id}",
    tvTemplate: "https://vidnest.fun/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "autoembed",
    name: "AutoEmbed",
    badge: "Multi",
    movieTemplate: "https://autoembed.me/movie/tmdb/{id}",
    tvTemplate: "https://autoembed.me/tv/tmdb/{id}-{season}-{episode}",
    enabled: true,
  },
  {
    id: "moviesapi",
    name: "MoviesAPI",
    badge: "Backup",
    movieTemplate: "https://moviesapi.to/movie/{id}",
    tvTemplate: "https://moviesapi.to/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "nontongo",
    name: "Nontongo",
    badge: "Backup",
    movieTemplate: "https://nontongo.win/embed/movie/{id}",
    tvTemplate: "https://nontongo.win/embed/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "viduki",
    name: "Viduki",
    badge: "Backup",
    movieTemplate: "https://www.viduki.net/1/movie/{id}",
    tvTemplate: "https://www.viduki.net/1/tv/{id}/{season}/{episode}",
    enabled: true,
  },
];

function resolveActiveProvider(
  providers: StreamProvider[],
  currentId: string,
): string {
  if (providers.some((p) => p.id === currentId && p.enabled)) {
    return currentId;
  }
  return providers.find((p) => p.enabled && isPrimaryProvider(p.id))?.id ??
    providers.find((p) => p.enabled)?.id ?? "";
}

export const MAX_EPISODE_PROGRESS_ENTRIES = 500;

function pruneEpisodeProgress(
  progress: Record<string, EpisodeProgressEntry>,
): Record<string, EpisodeProgressEntry> {
  const entries = Object.entries(progress);
  if (entries.length <= MAX_EPISODE_PROGRESS_ENTRIES) {
    return progress;
  }
  return Object.fromEntries(
    entries
      .sort((a, b) => b[1].lastWatchedAt - a[1].lastWatchedAt)
      .slice(0, MAX_EPISODE_PROGRESS_ENTRIES),
  );
}

// v8 seed: entries written before per-episode tracking keep their saved
// position by becoming the progress record for their episode
function seedEpisodeProgress(
  entries: ContinueWatchingEntry[],
): Record<string, EpisodeProgressEntry> {
  const seeded: Record<string, EpisodeProgressEntry> = {};
  for (const entry of entries) {
    const key = episodeProgressKey(
      entry.mediaType,
      entry.id,
      entry.season,
      entry.episode,
    );
    seeded[key] = {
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
  return seeded;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      taste: EMPTY_TASTE,
      setTaste: (item, vote) => set(({ taste }) => ({ taste: updateTaste(taste, item, vote) })),
      watchlist: [],
      continueWatching: [],
      episodeProgress: {},
      providers: DEFAULT_PROVIDERS,
      activeProviderId: DEFAULT_PROVIDERS[0].id,
      cinema: DEFAULT_CINEMA,
      setCinema: (patch) => set(({ cinema }) => ({ cinema: { ...cinema, ...patch } })),
      cinemaDim: false,
      isInWatchlist: (id, mediaType) =>
        get().watchlist.some(
          (entry) => entry.id === id && entry.mediaType === mediaType,
        ),
      toggleWatchlist: (entry) =>
        set((state) => {
          const exists = state.watchlist.some(
            (w) => w.id === entry.id && w.mediaType === entry.mediaType,
          );
          if (exists) {
            return {
              watchlist: state.watchlist.filter(
                (w) => !(w.id === entry.id && w.mediaType === entry.mediaType),
              ),
            };
          }
          return {
            watchlist: [{ ...entry, addedAt: Date.now() }, ...state.watchlist],
          };
        }),
      removeFromWatchlist: (id, mediaType) =>
        set((state) => ({
          watchlist: state.watchlist.filter(
            (w) => !(w.id === id && w.mediaType === mediaType),
          ),
        })),
      recordWatch: (entry) =>
        set((state) => {
          const existing = state.continueWatching.find(
            (c) => c.id === entry.id && c.mediaType === entry.mediaType,
          );
          const sameEpisode =
            existing !== undefined &&
            existing.season === entry.season &&
            existing.episode === entry.episode;
          const key = episodeProgressKey(
            entry.mediaType,
            entry.id,
            entry.season,
            entry.episode,
          );
          const saved = state.episodeProgress[key];
          const carried = sameEpisode ? existing : saved;
          const merged: ContinueWatchingEntry = {
            ...entry,
            positionSeconds:
              entry.positionSeconds ?? carried?.positionSeconds ?? 0,
            durationSeconds:
              entry.durationSeconds ?? carried?.durationSeconds ?? null,
            providerId: entry.providerId ?? carried?.providerId ?? null,
            finished:
              entry.finished ??
              (sameEpisode ? (existing.finished ?? false) : (saved?.finished ?? false)),
            lastWatchedAt: Date.now(),
          };
          return {
            continueWatching: [
              merged,
              ...state.continueWatching.filter(
                (c) => !(c.id === entry.id && c.mediaType === entry.mediaType),
              ),
            ],
            episodeProgress: pruneEpisodeProgress({
              ...state.episodeProgress,
              [key]: {
                id: entry.id,
                mediaType: entry.mediaType,
                title: entry.title,
                season: entry.season,
                episode: entry.episode,
                positionSeconds: merged.positionSeconds ?? 0,
                durationSeconds: merged.durationSeconds ?? null,
                providerId: merged.providerId ?? null,
                finished: merged.finished ?? false,
                lastWatchedAt: merged.lastWatchedAt,
              },
            }),
          };
        }),
      recordProgress: (entry) => {
        if (!entry.profileId || entry.profileId !== useProfileStore.getState().activeProfileId ||
            !Number.isFinite(entry.positionSeconds) || entry.positionSeconds < 1 ||
            entry.positionSeconds > MAX_PLAYBACK_SECONDS) return;
        set((state) => {
          const key = episodeProgressKey(
            entry.mediaType,
            entry.id,
            entry.season,
            entry.episode,
          );
          const previous = state.episodeProgress[key];
          const positionSeconds = Math.floor(entry.positionSeconds);
          const duration = entry.durationSeconds ?? previous?.durationSeconds;
          const durationSeconds = duration && duration >= positionSeconds && duration <= MAX_PLAYBACK_SECONDS
            ? duration : null;
          const finished =
            entry.finished ??
            isFinishedPosition(positionSeconds, durationSeconds);
          const now = Date.now();
          const progressEntry: EpisodeProgressEntry = {
            id: entry.id,
            mediaType: entry.mediaType,
            title: entry.title,
            season: entry.season,
            episode: entry.episode,
            positionSeconds,
            durationSeconds,
            providerId: entry.providerId ?? previous?.providerId ?? null,
            finished,
            lastWatchedAt: now,
          };
          const continueEntry: ContinueWatchingEntry = {
            id: entry.id,
            mediaType: entry.mediaType,
            title: entry.title,
            posterPath: entry.posterPath,
            backdropPath: entry.backdropPath,
            season: entry.season,
            episode: entry.episode,
            positionSeconds,
            durationSeconds,
            providerId: progressEntry.providerId,
            finished,
            lastWatchedAt: now,
          };
          return {
            continueWatching: [
              continueEntry,
              ...state.continueWatching.filter(
                (c) => !(c.id === entry.id && c.mediaType === entry.mediaType),
              ),
            ],
            episodeProgress: pruneEpisodeProgress({
              ...state.episodeProgress,
              [key]: progressEntry,
            }),
          };
        });
      },
      clearEpisodeProgress: (id, mediaType, season, episode) =>
        set((state) => {
          const key = episodeProgressKey(mediaType, id, season, episode);
          const previous = state.episodeProgress[key];
          const episodeProgress = previous
            ? {
                ...state.episodeProgress,
                [key]: {
                  ...previous,
                  positionSeconds: 0,
                  finished: false,
                  lastWatchedAt: Date.now(),
                } satisfies EpisodeProgressEntry,
              }
            : state.episodeProgress;
          const continueWatching = state.continueWatching.map((entry) =>
            entry.id === id &&
            entry.mediaType === mediaType &&
            entry.season === season &&
            entry.episode === episode
              ? { ...entry, positionSeconds: 0, finished: false }
              : entry,
          );
          return { episodeProgress, continueWatching };
        }),
      removeFromContinueWatching: (id, mediaType) =>
        set((state) => {
          const episodeProgress = Object.fromEntries(
            Object.entries(state.episodeProgress).filter(
              ([key, progress]) =>
                !(progress.id === id && progress.mediaType === mediaType) &&
                key !== episodeProgressKey(mediaType, id, null, null),
            ),
          );
          return {
            continueWatching: state.continueWatching.filter(
              (c) => !(c.id === id && c.mediaType === mediaType),
            ),
            episodeProgress,
          };
        }),
      addProvider: (p) =>
        set((state) => {
          const providers = [...state.providers, p];
          return {
            providers,
            activeProviderId: resolveActiveProvider(
              providers,
              state.activeProviderId,
            ),
          };
        }),
      updateProvider: (id, patch) =>
        set((state) => {
          const providers = state.providers.map((p) =>
            p.id === id ? { ...p, ...patch } : p,
          );
          return {
            providers,
            activeProviderId: resolveActiveProvider(providers, state.activeProviderId),
          };
        }),
      removeProvider: (id) =>
        set((state) => {
          const providers = state.providers.filter((p) => p.id !== id);
          return {
            providers,
            activeProviderId: resolveActiveProvider(
              providers,
              state.activeProviderId,
            ),
          };
        }),
      toggleProviderEnabled: (id) =>
        set((state) => {
          const providers = state.providers.map((p) =>
            p.id === id ? { ...p, enabled: !p.enabled } : p,
          );
          return {
            providers,
            activeProviderId: resolveActiveProvider(
              providers,
              state.activeProviderId,
            ),
          };
        }),
      moveProvider: (id, direction) =>
        set((state) => {
          const index = state.providers.findIndex((p) => p.id === id);
          const target = index + direction;
          if (index === -1 || target < 0 || target >= state.providers.length) {
            return {};
          }
          const providers = [...state.providers];
          const moved = providers[index];
          providers[index] = providers[target];
          providers[target] = moved;
          return { providers };
        }),
      resetProviders: () =>
        set({
          providers: DEFAULT_PROVIDERS.map((p) => ({ ...p })),
          activeProviderId: DEFAULT_PROVIDERS[0].id,
        }),
      setActiveProvider: (id) => set({ activeProviderId: id }),
      toggleCinemaDim: () =>
        set((state) => ({ cinemaDim: !state.cinemaDim })),
    }),
    {
      name: "cryonex-store",
      // storage adapter namespaces this record by the active profile
      storage: createJSONStorage(() => ({
        getItem,
        setItem,
        removeItem,
      })),
      version: 9,
      migrate: (persisted, version) => {
        const state = persisted as Partial<AppState> | undefined;
        if (!state?.providers) {
          const entries = state?.continueWatching ?? [];
          return {
            ...state,
            providers: DEFAULT_PROVIDERS,
            activeProviderId: resolveActiveProvider(DEFAULT_PROVIDERS, state?.activeProviderId ?? ""),
            continueWatching: entries,
            episodeProgress: state?.episodeProgress ?? seedEpisodeProgress(entries),
          } as AppState;
        }
        // v6+ already had these sources; a missing entry means the viewer removed it.
        const missing = version >= 6 ? [] : DEFAULT_PROVIDERS.filter(
          (def) => !state.providers?.some((p) => p.id === def.id),
        );
        const providers = [...state.providers, ...missing].map((p) => {
          const upgraded =
            version < 6 && p.id === "vidjoy" &&
            p.movieTemplate === "https://vidjoy.pro/movie/{id}"
              ? {
                  ...p,
                  movieTemplate: "https://vidjoy.pro/embed/movie/{id}",
                  tvTemplate:
                    "https://vidjoy.pro/embed/tv/{id}/{season}/{episode}",
                }
              : p;
          const stock = DEFAULT_PROVIDERS.find((source) => source.id === p.id);
          const oldBadge =
            (p.id === "cinemaos" && p.badge === "4K") ||
            ((p.id === "vidrift" || p.id === "mapple") && p.badge === "Primary");
          return {
            ...upgraded,
            badge: oldBadge && stock && stock.name === p.name &&
              stock.movieTemplate === p.movieTemplate && stock.tvTemplate === p.tvTemplate
              ? stock.badge : p.badge,
            sandboxBypass: upgraded.sandboxBypass ?? false,
          };
        });
        // v8 doesn't distinguish a saved VidRift selection from the former default.
        const activeProviderId = resolveActiveProvider(providers, state.activeProviderId ?? "");
        const entries = state.continueWatching ?? [];
        return {
          ...state,
          providers,
          activeProviderId,
          continueWatching: entries,
          // v8: per-episode progress map, seeded from the continue entries
          episodeProgress:
            state.episodeProgress ?? seedEpisodeProgress(entries),
        } as AppState;
      },
      // A pre-customization v8 profile may not contain cinema at all.
      merge: (persisted, current) => {
        const previous = persisted as Partial<AppState> | undefined;
        return {
          ...current, ...previous,
          taste: readTaste(previous?.taste),
          cinema: readCinema(previous?.cinema) ?? DEFAULT_CINEMA,
          cinemaDim: false,
        };
      },
      partialize: (state) => ({
        cinema: state.cinema,
        taste: state.taste,
        watchlist: state.watchlist,
        continueWatching: state.continueWatching,
        episodeProgress: state.episodeProgress,
        providers: state.providers,
        activeProviderId: state.activeProviderId,
      }),
    },
  ),
);
