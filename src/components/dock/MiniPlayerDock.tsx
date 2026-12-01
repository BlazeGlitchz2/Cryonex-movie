import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Play,
  RefreshCw,
  X,
} from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  EXPO_IN,
  SPRING_CARD,
  SPRING_SNAPPY,
  SPRING_STAGE,
} from "../../services/motion";
import {
  fetchMediaDetails,
  fetchSeasonEpisodes,
} from "../../services/tmdb";
import { recordRecentServer } from "../../services/recentServers";
import { orderByPrimary } from "../../services/serverOrder";
import { useAppStore } from "../../store/useAppStore";
import { buildWatchPath } from "../shared/MediaCard";
import { standardQueryOptions } from "../shared/MediaRow";
import TmdbImage from "../shared/TmdbImage";

// dock transport keeps 44px touch targets on coarse pointers; desktop sizes unchanged
const CIRCLE_BTN =
  "grid size-10 [@media(pointer:coarse)]:size-11 shrink-0 place-items-center rounded-full border-2 border-white/50 bg-white/5 text-ink transition-colors duration-250 ease-smooth hover:border-white disabled:cursor-not-allowed disabled:border-white/20 disabled:opacity-40";

// secondary transport (episode steps, server cycle, theater) collapses at
// rest and opens on hover or keyboard focus; touch keeps it open
const EXPAND =
  "flex items-center gap-2 overflow-hidden opacity-0 max-w-0 transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/dock:max-w-[13rem] group-hover/dock:opacity-100 group-focus-within/dock:max-w-[13rem] group-focus-within/dock:opacity-100 [@media(hover:none)]:max-w-[13rem] [@media(hover:none)]:opacity-100";

export function MiniPlayerDock() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const entry = useAppStore((state) => state.continueWatching[0]);
  const lastWatchedAt = useAppStore(
    (state) => state.continueWatching[0]?.lastWatchedAt ?? 0,
  );
  const providers = useAppStore((state) => state.providers);
  const activeProviderId = useAppStore((state) => state.activeProviderId);
  const setActiveProvider = useAppStore((state) => state.setActiveProvider);

  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  // dismissing remembers the watch stamp; the next recordWatch changes it and the dock returns
  const dismissed = dismissedAt === lastWatchedAt;

  const isTv = entry?.mediaType === "tv";
  const season = entry?.season ?? null;
  const episode = entry?.episode ?? null;

  const detailsQuery = useQuery({
    queryKey: ["details", "tv", entry?.id],
    queryFn: () => fetchMediaDetails("tv", entry!.id),
    enabled: isTv && entry !== undefined,
    ...standardQueryOptions,
  });
  const episodesQuery = useQuery({
    queryKey: ["episodes", entry?.id, season],
    queryFn: () => fetchSeasonEpisodes(entry!.id, season!),
    enabled: isTv && season !== null,
    ...standardQueryOptions,
  });
  // prev across a season boundary needs the previous season's episode count
  const prevSeasonQuery = useQuery({
    queryKey: ["episodes", entry?.id, season !== null ? season - 1 : null],
    queryFn: () => fetchSeasonEpisodes(entry!.id, season! - 1),
    enabled: isTv && season !== null && season > 1 && episode === 1,
    ...standardQueryOptions,
  });

  const episodes = episodesQuery.data;
  const nextTarget = (() => {
    if (!isTv || season === null || episode === null || !episodes) return null;
    const maxInSeason = Math.max(...episodes.map((e) => e.episodeNumber));
    if (episode < maxInSeason) return { season, episode: episode + 1 };
    const nextSeason = (detailsQuery.data?.seasons ?? [])
      .filter((s) => s.seasonNumber > season && s.episodeCount > 0)
      .sort((a, b) => a.seasonNumber - b.seasonNumber)[0];
    return nextSeason ? { season: nextSeason.seasonNumber, episode: 1 } : null;
  })();
  const prevTarget = (() => {
    if (!isTv || season === null || episode === null) return null;
    if (episode > 1) return { season, episode: episode - 1 };
    if (season > 1 && prevSeasonQuery.data && prevSeasonQuery.data.length > 0) {
      return {
        season: season - 1,
        episode: Math.max(...prevSeasonQuery.data.map((e) => e.episodeNumber)),
      };
    }
    return null;
  })();

  const enabledProviders = providers.filter((provider) => provider.enabled);
  const orderedProviders = orderByPrimary(enabledProviders);
  const activeProvider =
    enabledProviders.find((provider) => provider.id === activeProviderId) ??
    enabledProviders[0];

  const cycleServer = () => {
    if (orderedProviders.length === 0) return;
    const index = orderedProviders.findIndex(
      (provider) => provider.id === activeProviderId,
    );
    const next = orderedProviders[(index + 1) % orderedProviders.length];
    setActiveProvider(next.id);
    recordRecentServer(next.id);
  };

  // the theater page is the full experience, the dock never floats over it
  const visible =
    entry !== undefined && !dismissed && !pathname.startsWith("/watch");

  const thumbClass =
    "size-11 shrink-0 rounded-xl border border-hairline object-cover transition-transform duration-350 ease-smooth group-hover/dock:scale-[1.06]";

  return (
    <AnimatePresence>
      {visible && entry && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
            transition: SPRING_STAGE,
          }}
          exit={{
            opacity: 0,
            y: 16,
            scale: 0.97,
            transition: { duration: 0.18, ease: EXPO_IN },
          }}
          whileHover={{
            y: -3,
            transition: SPRING_CARD,
          }}
          className="material-dock group/dock fixed left-1/2 z-40 flex w-max -translate-x-1/2 items-center gap-3 rounded-hero px-5 py-2.5 dock-bottom max-lg:gap-2 max-lg:px-3 max-lg:max-w-[calc(100vw-2rem)] max-lg:dock-bottom-raised md:max-w-2xl lg:max-w-3xl"
        >
          {/* hairline catch-light along the dock rim, not a glow */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
          />

          {entry.backdropPath ? (
            <TmdbImage
              // tmdb.ts exposes no w300 size; w500 is the smallest allowed
              path={entry.backdropPath}
              size="w500"
              alt=""
              width={44}
              height={44}
              className={thumbClass}
            />
          ) : entry.posterPath ? (
            <TmdbImage
              key={entry.posterPath}
              path={entry.posterPath}
              size="w500"
              alt=""
              width={44}
              height={44}
              className={thumbClass}
            />
          ) : (
            <div
              aria-hidden="true"
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-hairline bg-surface-2 font-display text-sm font-bold text-ink-dim"
            >
              {entry.title.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">
              {entry.title}
            </p>
            <p className="flex min-w-0 items-baseline gap-1.5 text-xs text-ink-dim">
              <span className="shrink-0">
                {isTv && season !== null && episode !== null
                  ? `S${season} E${episode}`
                  : "Movie"}
              </span>
              <span aria-hidden="true" className="shrink-0">
                ·
              </span>
              <span className="min-w-0 truncate">
                {activeProvider ? activeProvider.name : "No server"}
              </span>
              {activeProvider && (
                // emerald marks the real active server, not decoration
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 self-center rounded-full bg-emerald"
                />
              )}
            </p>
          </div>

          <div aria-hidden="true" className="h-8 w-px shrink-0 bg-white/[0.06] max-lg:hidden" />

          {isTv && (
            <div className={EXPAND}>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={SPRING_SNAPPY}
                disabled={!prevTarget}
                onClick={() =>
                  prevTarget &&
                  navigate(
                    buildWatchPath(
                      "tv",
                      entry.id,
                      prevTarget.season,
                      prevTarget.episode,
                    ),
                  )
                }
                aria-label={
                  prevTarget
                    ? `Play previous episode of ${entry.title}`
                    : `No previous episode of ${entry.title}`
                }
                title={prevTarget ? "Previous episode" : "No previous episode"}
                className={CIRCLE_BTN}
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={SPRING_SNAPPY}
                disabled={!nextTarget}
                onClick={() =>
                  nextTarget &&
                  navigate(
                    buildWatchPath(
                      "tv",
                      entry.id,
                      nextTarget.season,
                      nextTarget.episode,
                    ),
                  )
                }
                aria-label={
                  nextTarget
                    ? `Play next episode of ${entry.title}`
                    : `No next episode of ${entry.title}`
                }
                title={nextTarget ? "Next episode" : "No next episode"}
                className={CIRCLE_BTN}
              >
                <ChevronRight size={20} aria-hidden="true" />
              </motion.button>
            </div>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={() =>
              navigate(
                buildWatchPath(
                  entry.mediaType,
                  entry.id,
                  entry.season,
                  entry.episode,
                ),
              )
            }
            aria-label={`Continue ${entry.title}`}
            title={`Resume ${entry.title}`}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-canvas transition-colors duration-250 ease-smooth hover:bg-white/80"
          >
            <Play size={20} aria-hidden="true" className="fill-current" />
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={() => setDismissedAt(lastWatchedAt)}
            aria-label="Hide mini player"
            title="Hide mini player"
            className={`${CIRCLE_BTN} lg:[@media(pointer:fine)]:size-9 border`}
          >
            <X size={16} aria-hidden="true" />
          </motion.button>

          <div className={EXPAND}>
            <div
              aria-hidden="true"
              className="h-8 w-px shrink-0 bg-white/[0.06] max-lg:hidden"
            />
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              disabled={enabledProviders.length === 0}
              onClick={cycleServer}
              aria-label={
                enabledProviders.length > 1
                  ? `Switch server from ${activeProvider?.name ?? "none"}`
                  : "Switch server"
              }
              title={
                enabledProviders.length > 1
                  ? `Switch server (current: ${activeProvider?.name ?? "none"})`
                  : "Switch server"
              }
              className={`${CIRCLE_BTN} lg:[@media(pointer:fine)]:size-9 border`}
            >
              <RefreshCw size={16} aria-hidden="true" />
            </motion.button>
            {/* duplicates the resume play navigation, hidden where width is tightest */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              onClick={() =>
                navigate(
                  buildWatchPath(
                    entry.mediaType,
                    entry.id,
                    entry.season,
                    entry.episode,
                  ),
                )
              }
              aria-label={`Open ${entry.title} in theater`}
              title="Open theater"
              className={`${CIRCLE_BTN} lg:[@media(pointer:fine)]:size-9 max-[419px]:hidden border`}
            >
              <Maximize2 size={16} aria-hidden="true" />
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default MiniPlayerDock;
