import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  getItem,
  removeItem,
  setItem,
} from "../services/profileStorage";
import type {
  ContinueWatchingEntry,
  MediaType,
  StreamProvider,
  WatchlistEntry,
} from "../types/media";

interface AppState {
  watchlist: WatchlistEntry[];
  continueWatching: ContinueWatchingEntry[];
  providers: StreamProvider[];
  activeProviderId: string;
  cinemaDim: boolean;
  isInWatchlist: (id: number, mediaType: MediaType) => boolean;
  toggleWatchlist: (entry: Omit<WatchlistEntry, "addedAt">) => void;
  removeFromWatchlist: (id: number, mediaType: MediaType) => void;
  recordWatch: (entry: Omit<ContinueWatchingEntry, "lastWatchedAt">) => void;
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

// owner pin: VidRift and Mapple lead the switch bar, the dropdown pin row and
// every cycle order. Everything after them keeps the curl timing order.
export const PRIMARY_PROVIDER_IDS = ["vidrift", "mapple"] as const;

export function isPrimaryProvider(id: string): boolean {
  return PRIMARY_PROVIDER_IDS.some((primary) => primary === id);
}

export const DEFAULT_PROVIDERS: StreamProvider[] = [
  {
    id: "vidrift",
    name: "VidRift",
    badge: "Primary",
    movieTemplate: "https://embed.vidrift.net/embed/movie/{id}",
    tvTemplate:
      "https://embed.vidrift.net/embed/tv/{id}/{season}/{episode}",
    enabled: true,
  },
  {
    id: "mapple",
    name: "Mapple",
    badge: "Primary",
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
    id: "cinemaos",
    name: "CinemaOS",
    badge: "4K",
    movieTemplate: "https://cinemaos.tech/player/{id}",
    tvTemplate: "https://cinemaos.tech/player/{id}/{season}/{episode}",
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
  return providers.find((p) => p.enabled)?.id ?? "";
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      watchlist: [],
      continueWatching: [],
      providers: DEFAULT_PROVIDERS,
      activeProviderId: DEFAULT_PROVIDERS[0].id,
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
        set((state) => ({
          continueWatching: [
            { ...entry, lastWatchedAt: Date.now() },
            ...state.continueWatching.filter(
              (c) => !(c.id === entry.id && c.mediaType === entry.mediaType),
            ),
          ],
        })),
      removeFromContinueWatching: (id, mediaType) =>
        set((state) => ({
          continueWatching: state.continueWatching.filter(
            (c) => !(c.id === id && c.mediaType === mediaType),
          ),
        })),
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
        set((state) => ({
          providers: state.providers.map((p) =>
            p.id === id ? { ...p, ...patch } : p,
          ),
        })),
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
        set((state) => ({
          providers: DEFAULT_PROVIDERS.map((p) => ({ ...p })),
          activeProviderId: resolveActiveProvider(
            DEFAULT_PROVIDERS,
            state.activeProviderId,
          ),
        })),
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
      version: 7,
      migrate: (persisted) => {
        const state = persisted as Partial<AppState> | undefined;
        if (!state?.providers) {
          return state as AppState;
        }
        // merge in default providers added after the stored state was written,
        // upgrade broken legacy vidjoy templates, and backfill sandboxBypass
        const missing = DEFAULT_PROVIDERS.filter(
          (def) => !state.providers?.some((p) => p.id === def.id),
        );
        const merged = [...state.providers, ...missing].map((p) => {
          const upgraded =
            p.id === "vidjoy" &&
            p.movieTemplate === "https://vidjoy.pro/movie/{id}"
              ? {
                  ...p,
                  movieTemplate: "https://vidjoy.pro/embed/movie/{id}",
                  tvTemplate:
                    "https://vidjoy.pro/embed/tv/{id}/{season}/{episode}",
                }
              : p;
          return {
            ...upgraded,
            sandboxBypass: upgraded.sandboxBypass ?? false,
          };
        });
        // v7: pin the owner's primary pair to the front for existing profiles
        const primaryIds: string[] = [...PRIMARY_PROVIDER_IDS];
        const pinned = primaryIds
          .map((id) => merged.find((p) => p.id === id))
          .filter((p) => p !== undefined)
          .map((p) => ({ ...p, enabled: true, badge: "Primary" }));
        const rest = merged.filter((p) => !primaryIds.includes(p.id));
        const providers = [...pinned, ...rest];
        const activeLost =
          !providers.some(
            (p) => p.id === state.activeProviderId && p.enabled,
          ) || state.activeProviderId === "vidzee";
        const activeProviderId = activeLost
          ? (providers.find((p) => p.id === "vidrift")?.id ??
            providers.find((p) => p.enabled)?.id ??
            "")
          : (state.activeProviderId ?? "");
        return {
          ...state,
          providers,
          activeProviderId,
        } as AppState;
      },
      partialize: (state) => ({
        watchlist: state.watchlist,
        continueWatching: state.continueWatching,
        providers: state.providers,
        activeProviderId: state.activeProviderId,
      }),
    },
  ),
);
