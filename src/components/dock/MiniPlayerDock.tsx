import { buildWatchPath, standardQueryOptions } from "../shared/catalogueUtils";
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
import { useState, useSyncExternalStore } from "react";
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
import {
  formatPlaybackTime,
  formatTimeLeft,
  progressFraction,
  RESUME_MIN_SECONDS,
} from "../../services/watchProgress";
import { useProfileStore } from "../../store/useProfileStore";
import { useAppStore } from "../../store/useAppStore";

import TmdbImage from "../shared/TmdbImage";

// dock transport grows to 44px targets on coarse pointers
const CIRCLE_BTN =
  "grid size-10 [@media(any-pointer:coarse)]:size-11 shrink-0 place-items-center rounded-full border-2 border-white/50 bg-white/5 text-ink transition-colors duration-250 ease-smooth hover:border-white disabled:cursor-not-allowed disabled:border-white/20 disabled:opacity-40";

// secondary transport (episode steps, server cycle, theater) collapses at
// rest and opens on hover or keyboard focus; touch keeps it open
const EXPAND =
  "dock-more flex items-center gap-2 overflow-hidden opacity-0 max-w-0 transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/dock:max-w-[13rem] group-hover/dock:opacity-100 group-focus-within/dock:max-w-[13rem] group-focus-within/dock:opacity-100 [@media(any-pointer:coarse)]:max-w-[13rem] [@media(any-pointer:coarse)]:opacity-100";

// Match the CSS transport breakpoint; the phone dock only needs local watch state.
const SHOW_TRANSPORT = window.matchMedia("(min-width: 681px) and (min-height: 501px), (min-width: 1024px)");
function subscribeTransport(listener: () => void) {
  SHOW_TRANSPORT.addEventListener("change", listener);
  return () => SHOW_TRANSPORT.removeEventListener("change", listener);
}

export function MiniPlayerDock() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const openTheater = (path: string) => navigate(path, { state: { from: pathname + search } });
  const entry = useAppStore((state) => state.continueWatching[0]);
  const lastWatchedAt = useAppStore(
    (state) => state.continueWatching[0]?.lastWatchedAt ?? 0,
  );
  const providers = useAppStore((state) => state.providers);
  const activeProviderId = useAppStore((state) => state.activeProviderId);
  const setActiveProvider = useAppStore((state) => state.setActiveProvider);

  const profileId = useProfileStore((s) => s.activeProfileId);
  const watchStamp = JSON.stringify([profileId, entry?.mediaType, entry?.id, entry?.season, entry?.episode, lastWatchedAt]);
  const [dismissedStamp, setDismissedStamp] = useState<string | null>(null);
  const dismissed = dismissedStamp === watchStamp;

  const isTv = entry?.mediaType === "tv";
  const season = entry?.season ?? null;
  const episode = entry?.episode ?? null;

  const visible = entry !== undefined && !dismissed && !pathname.startsWith("/watch");
  const transport = useSyncExternalStore(subscribeTransport, () => SHOW_TRANSPORT.matches);
  const loadEpisodes = visible && isTv && transport;
  const detailsQuery = useQuery({
    queryKey: ["details", "tv", entry?.id],
    queryFn: () => fetchMediaDetails("tv", entry!.id),
    enabled: loadEpisodes,
    ...standardQueryOptions,
  });
  const episodesQuery = useQuery({
    queryKey: ["episodes", entry?.id, season],
    queryFn: () => fetchSeasonEpisodes(entry!.id, season!),
    enabled: loadEpisodes && season !== null,
    ...standardQueryOptions,
  });
  // prev across a season boundary needs the previous season's episode count
  const prevSeasonQuery = useQuery({
    queryKey: ["episodes", entry?.id, season !== null ? season - 1 : null],
    queryFn: () => fetchSeasonEpisodes(entry!.id, season! - 1),
    enabled: loadEpisodes && season !== null && season > 1 && episode === 1,
    ...standardQueryOptions,
  });

  const episodes = episodesQuery.data;
  const nextTarget = (() => {
    if (
      !isTv ||
      season === null ||
      episode === null ||
      !episodes ||
      episodes.length === 0
    ) {
      return null;
    }
    const nextEpisode = episodes
      .filter((item) => item.episodeNumber > episode)
      .sort((a, b) => a.episodeNumber - b.episodeNumber)[0];
    if (nextEpisode) {
      return { season, episode: nextEpisode.episodeNumber };
    }
    const currentEpisode = episodes.find(
      (item) => item.episodeNumber === episode,
    );
    if (!currentEpisode) {
      return null;
    }
    const nextSeason = (detailsQuery.data?.seasons ?? [])
      .filter((item) => item.seasonNumber > season && item.episodeCount > 0)
      .sort((a, b) => a.seasonNumber - b.seasonNumber)[0];
    return nextSeason ? { season: nextSeason.seasonNumber, episode: 1 } : null;
  })();
  const prevTarget = (() => {
    if (!isTv || season === null || episode === null) return null;
    if (episodes) {
      const previousEpisode = episodes
        .filter((item) => item.episodeNumber < episode)
        .sort((a, b) => b.episodeNumber - a.episodeNumber)[0];
      if (previousEpisode) {
        return { season, episode: previousEpisode.episodeNumber };
      }
    }
    if (
      episode === 1 &&
      season > 1 &&
      prevSeasonQuery.data &&
      prevSeasonQuery.data.length > 0
    ) {
      return {
        season: season - 1,
        episode: Math.max(
          ...prevSeasonQuery.data.map((item) => item.episodeNumber),
        ),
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
    if (orderedProviders.length < 2) return;
    const index = orderedProviders.findIndex(
      (provider) => provider.id === activeProviderId,
    );
    const next = orderedProviders[(index + 1) % orderedProviders.length];
    setActiveProvider(next.id);
    recordRecentServer(next.id);
  };

  const dockFraction = progressFraction(
    entry?.positionSeconds,
    entry?.durationSeconds,
  );


  const resumeLabel = entry?.finished ? `Watch ${entry.title} again`
    : (entry?.positionSeconds ?? 0) >= RESUME_MIN_SECONDS
      ? `Resume ${entry?.title} at ${formatPlaybackTime(entry?.positionSeconds ?? 0)}`
      : `Play ${entry?.title}`;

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
          role="region"
          aria-label="Quick resume"
          className="cx-resume material-dock group/dock fixed left-1/2 z-40 flex w-max -translate-x-1/2 items-center gap-3 rounded-hero px-5 py-2.5 dock-bottom max-lg:w-[calc(100vw-2rem)] max-lg:gap-2 max-lg:px-3 max-lg:max-w-[calc(100vw-2rem)] max-lg:dock-bottom-raised md:max-w-2xl lg:max-w-3xl"
        >
          {/* hairline catch-light along the dock rim, not a glow */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
          />
          {dockFraction !== null && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-5 bottom-0 h-[3px] overflow-hidden rounded-full bg-white/15"
            >
              <span
                className="block h-full bg-white"
                style={{ width: `${Math.round(dockFraction * 100)}%` }}
              />
            </span>
          )}

          {entry.backdropPath ? (
            <TmdbImage
              path={entry.backdropPath}
              size="w342"
              alt=""
              width={44}
              height={44}
              className={thumbClass}
            />
          ) : entry.posterPath ? (
            <TmdbImage
              key={entry.posterPath}
              path={entry.posterPath}
              size="w342"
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

          <div className="min-w-0 max-lg:flex-1 lg:max-w-72">
            <p className="truncate text-sm font-semibold text-ink">
              {entry.title}
            </p>
            <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-ink-dim">
              <span className="shrink-0 rounded-full border border-hairline px-2 py-0.5 text-[11px] font-semibold text-ink">
                {isTv && season !== null && episode !== null
                  ? `S${season} E${episode}`
                  : "Movie"}
              </span>
              {!entry.finished && (entry.positionSeconds ?? 0) >= RESUME_MIN_SECONDS && (
                <span className="inline tabular-nums min-[681px]:hidden">{formatPlaybackTime(entry.positionSeconds ?? 0)}</span>
              )}
              <span className={`min-w-0 truncate ${!entry.finished && (entry.positionSeconds ?? 0) >= RESUME_MIN_SECONDS ? "max-[680px]:hidden" : ""}`}>
                {entry.finished
                  ? "Finished"
                  : (entry.positionSeconds ?? 0) >= RESUME_MIN_SECONDS
                    ? [
                        `Resume ${formatPlaybackTime(entry.positionSeconds ?? 0)}`,
                        formatTimeLeft(
                          entry.positionSeconds,
                          entry.durationSeconds,
                        ),
                        activeProvider ? activeProvider.name : "No server",
                      ]
                        .filter((part): part is string => part !== null)
                        .join(" · ")
                    : activeProvider
                      ? activeProvider.name
                      : "No server"}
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
                  openTheater(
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
                  openTheater(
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
              openTheater(
                buildWatchPath(
                  entry.mediaType,
                  entry.id,
                  entry.season,
                  entry.episode,
                ),
              )
            }
            aria-label={resumeLabel}
            title={resumeLabel}
            className="dock-play inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-0 text-canvas transition-colors duration-250 ease-smooth hover:bg-white/80 [@media(any-pointer:coarse)]:rounded-lg [@media(any-pointer:coarse)]:px-4"
          >
            <Play size={20} aria-hidden="true" className="fill-current" />
            <span className="hidden text-sm font-semibold [@media(any-pointer:coarse)]:inline">
              {entry.finished ? "Watch again" : (entry.positionSeconds ?? 0) >= RESUME_MIN_SECONDS ? "Resume" : "Play"}
            </span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={() => setDismissedStamp(watchStamp)}
            aria-label="Hide mini player"
            title="Hide mini player"
            className={`${CIRCLE_BTN} border`}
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
              disabled={enabledProviders.length < 2}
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
              className={`${CIRCLE_BTN} border`}
            >
              <RefreshCw size={16} aria-hidden="true" />
            </motion.button>
            {/* duplicates the resume play navigation, hidden where width is tightest */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              onClick={() =>
                openTheater(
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
              className={`${CIRCLE_BTN} max-[419px]:hidden border`}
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
