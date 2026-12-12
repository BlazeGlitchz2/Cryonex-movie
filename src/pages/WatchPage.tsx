import { PlaybackMarker } from "../components/watch/PlaybackMarker";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import type { Variants } from "framer-motion";
import { Check, Plus, RotateCcw, SkipForward, Star, X } from "lucide-react";
import {
  fetchMediaDetails,
  fetchSeasonEpisodes,
  tmdbImageUrl,
} from "../services/tmdb";
import { buildProviderUrl } from "../types/media";
import type { MediaType } from "../types/media";
import { useAppStore } from "../store/useAppStore";
import { useAppearanceStore } from "../store/useAppearanceStore";
import { useToastStore } from "../store/useToastStore";
import { useUIStore } from "../store/useUIStore";
import { useWatchProgressTracking } from "../hooks/useWatchProgressTracking";
import {
  applyResumeParam,
  formatPlaybackTime,
  formatTimeLeft,
  RESUME_MIN_SECONDS,
} from "../services/watchProgress";
import TmdbImage from "../components/shared/TmdbImage";
import MediaRow from "../components/shared/MediaRow";
import ServerBar from "../components/watch/ServerBar";
import TheaterPlayer from "../components/watch/TheaterPlayer";
import EpisodeList from "../components/watch/EpisodeList";
import CastScroller from "../components/watch/CastScroller";
import { recordRecentServer } from "../services/recentServers";
import { orderByPrimary } from "../services/serverOrder";
import { useServerPreconnect } from "../hooks/useServerPreconnect";
import { EXPO_OUT, SPRING_SNAPPY } from "../services/motion";
import { useAverageColor } from "../components/watch/useAverageColor";

const QUERY_OPTIONS = {
  staleTime: 5 * 60 * 1000,
  refetchOnWindowFocus: false,
} as const;

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055, delayChildren: 0.08 } },
};

const rise: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.34, ease: EXPO_OUT } },
};

type TabKey = "episodes" | "cast" | "similar";

const TAB_LABELS: Record<TabKey, string> = {
  episodes: "Episodes",
  cast: "Cast",
  similar: "Similar",
};

export default function WatchPage() {
  const params = useParams<{ id?: string; mediaType?: string }>();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabIdBase = useId();

  const mediaType: MediaType =
    params.mediaType === "movie" || params.mediaType === "tv"
      ? params.mediaType
      : location.pathname.startsWith("/watch/movie")
        ? "movie"
        : "tv";
  const id = Number(params.id);

  const continueWatching = useAppStore((state) => state.continueWatching);
  const providers = useAppStore((state) => state.providers);
  const activeProviderId = useAppStore((state) => state.activeProviderId);
  const setActiveProvider = useAppStore((state) => state.setActiveProvider);
  const cinemaDim = useAppStore((state) => state.cinemaDim);
  const toggleCinemaDim = useAppStore((state) => state.toggleCinemaDim);
  const isInWatchlist = useAppStore((state) =>
    state.isInWatchlist(id, mediaType),
  );
  const toggleWatchlist = useAppStore((state) => state.toggleWatchlist);
  const compatibilityMode = useAppearanceStore(
    (state) => state.compatibilityMode,
  );
  const setSourcesOpen = useUIStore((state) => state.setSourcesOpen);
  const pushToast = useToastStore((state) => state.pushToast);

  const isCoarsePointer =
    typeof window !== "undefined" &&
    window.matchMedia("(any-pointer: coarse)").matches;
  const [wideTheater, setWideTheater] = useState(isCoarsePointer);

  useServerPreconnect(providers);

  const resumeEntry = useMemo(
    () =>
      continueWatching.find(
        (entry) => entry.id === id && entry.mediaType === mediaType,
      ),
    [continueWatching, id, mediaType],
  );

  const rawSeason = searchParams.get("season");
  const rawEpisode = searchParams.get("episode");
  const season =
    rawSeason !== null && /^\d+$/.test(rawSeason) && Number.isSafeInteger(Number(rawSeason))
      ? Math.max(0, Number(rawSeason))
      : (resumeEntry?.season ?? 1);
  const episode =
    rawEpisode !== null && /^\d+$/.test(rawEpisode) && Number.isSafeInteger(Number(rawEpisode))
      ? Math.max(1, Number(rawEpisode))
      : (resumeEntry?.season === season ? resumeEntry.episode ?? 1 : 1);

  const validId = Number.isSafeInteger(id) && id > 0;

  const detailsQuery = useQuery({
    queryKey: ["details", mediaType, id],
    queryFn: () => fetchMediaDetails(mediaType, id),
    enabled: validId,
    ...QUERY_OPTIONS,
  });
  const details = detailsQuery.data;

  const episodesQuery = useQuery({
    queryKey: ["episodes", id, season],
    queryFn: () => fetchSeasonEpisodes(id, season),
    enabled: validId && mediaType === "tv",
    ...QUERY_OPTIONS,
  });

  useEffect(() => {
    if (!details?.title) {
      document.title = "Theater · Cryonex";
      return;
    }
    document.title =
      mediaType === "tv"
        ? `${details.title} S${season} E${episode} · Cryonex`
        : `${details.title} · Cryonex`;
  }, [details, mediaType, season, episode]);

  const enabledProviders = providers.filter((provider) => provider.enabled);
  const orderedProviders = orderByPrimary(enabledProviders);
  const activeProvider =
    enabledProviders.find((provider) => provider.id === activeProviderId) ??
    enabledProviders[0];

  const currentEpisodeRuntime =
    mediaType === "tv"
      ? (episodesQuery.data?.find(
          (item) => item.episodeNumber === episode,
        )?.runtime ?? null)
      : null;
  const durationHintSeconds =
    mediaType === "movie"
      ? details?.runtime
        ? details.runtime * 60
        : null
      : currentEpisodeRuntime
        ? currentEpisodeRuntime * 60
        : null;

  const progress = useWatchProgressTracking({
    mediaType,
    id,
    season: mediaType === "tv" ? season : null,
    episode: mediaType === "tv" ? episode : null,
    title: details?.title ?? null,
    posterPath: details?.posterPath ?? null,
    backdropPath: details?.backdropPath ?? null,
    providerId: activeProvider?.id ?? null,
    durationHintSeconds,
  });
  const [dismissedResumeKey, setDismissedResumeKey] = useState<string | null>(
    null,
  );

  const playerSrc = activeProvider
    ? applyResumeParam(
        buildProviderUrl(activeProvider, mediaType, id, season, episode),
        progress.resumeSeconds,
      )
    : "";

  const switchProvider = (providerId: string) => {
    if (!activeProvider || providerId === activeProvider.id) {
      return;
    }
    const position = progress.getCurrentPosition();
    progress.flush(true);
    setActiveProvider(providerId);
    recordRecentServer(providerId);
    if (position >= RESUME_MIN_SECONDS) {
      const name =
        providers.find((provider) => provider.id === providerId)?.name ??
        "the new server";
      pushToast({
        title: `Requested ${formatPlaybackTime(position)} on ${name}`,
      });
    }
  };

  const cycleNextServer = () => {
    if (orderedProviders.length < 2 || !activeProvider) {
      return;
    }
    const index = orderedProviders.findIndex(
      (provider) => provider.id === activeProvider.id,
    );
    const next = orderedProviders[(index + 1) % orderedProviders.length];
    switchProvider(next.id);
  };

  const ambientSource = details?.backdropPath ?? details?.posterPath ?? null;
  const ambientColor = useAverageColor(
    ambientSource ? `${tmdbImageUrl(ambientSource, "w500")}?fac=1` : null,
  );

  const nextTarget = useMemo(() => {
    if (mediaType !== "tv" || !details || !episodesQuery.data) {
      return null;
    }
    if (!episodesQuery.data.some((item) => item.episodeNumber === episode)) return null;
    const next = episodesQuery.data
      .filter((item) => item.episodeNumber > episode)
      .sort((a, b) => a.episodeNumber - b.episodeNumber)[0];
    if (next) return { season, episode: next.episodeNumber };
    const nextSeason = details.seasons
      .filter((item) => item.seasonNumber > season && item.episodeCount > 0)
      .sort((a, b) => a.seasonNumber - b.seasonNumber)[0];
    return nextSeason ? { season: nextSeason.seasonNumber, episode: 1 } : null;
  }, [mediaType, details, episodesQuery.data, season, episode]);

  const navigateEpisode = (nextSeason: number, nextEpisode: number) => {
    progress.flush(true);
    setSearchParams({
      season: String(nextSeason),
      episode: String(nextEpisode),
    });
    document.getElementById("canvas-scroll")?.scrollTo({ top: 0 });
  };

  const tabs: TabKey[] =
    mediaType === "tv" ? ["episodes", "cast", "similar"] : ["cast", "similar"];
  const defaultTab: TabKey = mediaType === "tv" ? "episodes" : "cast";
  const mediaKey = `${mediaType}-${id}`;
  const [tabSelection, setTabSelection] = useState<{
    key: string;
    tab: TabKey;
  }>({ key: mediaKey, tab: defaultTab });
  const activeTab: TabKey =
    tabSelection.key === mediaKey && tabs.includes(tabSelection.tab)
      ? tabSelection.tab
      : defaultTab;
  const setActiveTab = (tab: TabKey) =>
    setTabSelection({ key: mediaKey, tab });
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const onTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
      return;
    }
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + direction + tabs.length) % tabs.length;
    setActiveTab(tabs[next]);
    tabRefs.current[next]?.focus();
  };

  if (!validId) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-7xl flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="font-display text-xl font-bold text-ink">
          This watch link is broken.
        </p>
        <p className="text-sm text-ink-dim">
          The URL has no valid title id, so there is nothing to play.
        </p>
        <Link
          to="/"
          className="mt-2 rounded-ctl bg-accent px-4 py-2 text-sm font-semibold text-canvas [@media(any-pointer:coarse)]:min-h-11"
        >
          Go home
        </Link>
      </div>
    );
  }

  const metaParts = [
    details?.releaseYear ? String(details.releaseYear) : null,
    mediaType === "movie"
      ? (details?.runtime ? `${details.runtime} min` : null)
      : (details && details.numberOfSeasons > 0
          ? `${details.numberOfSeasons} season${details.numberOfSeasons === 1 ? "" : "s"}`
          : null),
    details
      ? details.genres
          .slice(0, 3)
          .map((genre) => genre.name)
          .join(", ") || null
      : null,
  ].filter((part): part is string => part !== null);

  const frameTitle = `Watching ${details?.title || "this title"}`;
  const backdropPath = details?.backdropPath ?? null;

  const pageWidth = isCoarsePointer
    ? wideTheater
      ? "max-w-none px-3"
      : "max-w-7xl px-10"
    : wideTheater
      ? "max-w-[1600px] px-8 max-lg:px-5"
      : "max-w-7xl px-8 max-lg:px-5";
  const pageBottom = isCoarsePointer
    ? "pb-[calc(4rem_+_env(safe-area-inset-bottom,0px))]"
    : "pb-16";

  const resumeInfo = progress.resumeInfo;
  const resumeProviderName = resumeInfo?.providerId
    ? (providers.find((provider) => provider.id === resumeInfo.providerId)
        ?.name ?? null)
    : null;
  const resumeTimeLeft = formatTimeLeft(
    resumeInfo?.seconds ?? 0,
    durationHintSeconds,
  );
  const showResumeBanner =
    resumeInfo !== null &&
    !resumeInfo.finished &&
    resumeInfo.seconds >= RESUME_MIN_SECONDS &&
    dismissedResumeKey !== progress.sessionKey;
  const showFinishedBanner = resumeInfo?.finished === true;

  return (
    <div
      className={`relative mx-auto transition-[max-width] duration-350 ease-smooth ${pageWidth} ${pageBottom}`}
    >
      {backdropPath && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.65, ease: EXPO_OUT }}
          className={`pointer-events-none absolute top-0 -z-10 h-[420px] overflow-hidden ${
            isCoarsePointer ? "inset-x-0" : "-inset-x-8 max-lg:-inset-x-5"
          }`}
        >
          <TmdbImage
            path={backdropPath}
            size="w1280"
            alt=""
            width={1280}
            height={720}
            className="h-full w-full object-cover opacity-[0.14] [mask-image:linear-gradient(to_bottom,black_35%,transparent)]"
          />
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, ease: EXPO_OUT, delay: 0.03 }}
        className="[@media(any-pointer:coarse)]:sticky [@media(any-pointer:coarse)]:top-0 [@media(any-pointer:coarse)]:z-30 [@media(any-pointer:coarse)]:bg-canvas/90 [@media(any-pointer:coarse)]:pb-1 [@media(any-pointer:coarse)]:pt-[max(env(safe-area-inset-top,0px),0.5rem)] [@media(any-pointer:coarse)]:backdrop-blur-md"
      >
        <ServerBar
          title={details?.title || null}
          episodeLabel={mediaType === "tv" ? `S${season} E${episode}` : null}
          cinemaDim={cinemaDim}
          onToggleCinemaDim={toggleCinemaDim}
          wideTheater={wideTheater}
          onToggleWideTheater={() => setWideTheater((wide) => !wide)}
          onReloadStream={progress.reload}
          extra={
            nextTarget ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.95, transition: SPRING_SNAPPY }}
                onClick={() =>
                  navigateEpisode(nextTarget.season, nextTarget.episode)
                }
                className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-white/10 px-4 text-xs font-semibold text-ink transition-colors duration-[250ms] ease-smooth hover:border-white/25 hover:bg-white/20 [@media(any-pointer:coarse)]:min-h-11"
              >
                <SkipForward size={15} aria-hidden="true" />
                Next Episode
              </motion.button>
            ) : null
          }
        />
      </motion.div>

      <div className="mx-auto w-full">
        {orderedProviders.length > 1 && (
          <div className="mt-1.5 flex items-center gap-2">
            <span className="shrink-0 pl-1 text-xs font-semibold text-ink-dim">
              Servers
            </span>
            <div
              role="group"
              aria-label="Quick switch server"
              className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {orderedProviders.map((provider) => {
                const selected = provider.id === activeProvider?.id;
                return (
                  <button
                    key={provider.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => switchProvider(provider.id)}
                    className={`flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors duration-[250ms] ease-smooth [@media(any-pointer:coarse)]:min-h-11 ${
                      selected
                        ? "border-emerald/55 bg-emerald/[0.1] text-ink"
                        : "border-hairline bg-white/[0.04] text-ink-dim hover:border-white/20 hover:text-ink"
                    }`}
                  >
                    {selected && (
                      <Check
                        size={13}
                        aria-hidden="true"
                        className="shrink-0 text-emerald"
                      />
                    )}
                    <span className="max-w-36 truncate">{provider.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {(showResumeBanner || showFinishedBanner) && activeProvider && (
          <div
            role="status"
            className="material-card mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card px-4 py-2.5"
          >
            <p className="min-w-0 flex-1 text-sm text-ink">
              {showFinishedBanner ? (
                <>
                  <span className="font-semibold">Finished.</span>{" "}
                  <span className="text-ink-dim">
                    Saved as watched on {activeProvider.name}.
                  </span>
                </>
              ) : (
                <>
                  <span className="font-semibold">
                    Resume requested at {formatPlaybackTime(resumeInfo?.seconds ?? 0)}.
                  </span>{" "}
                  <span className="text-ink-dim">
                    {resumeTimeLeft ? `${resumeTimeLeft} · ` : ""}
                    {resumeProviderName
                      ? `saved from ${resumeProviderName}`
                      : "saved on this device"}
                    . If {activeProvider.name} starts over, skip to the saved time.
                  </span>
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                progress.restartFromBeginning();
              }}
              className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-white/[0.06] px-3.5 text-xs font-semibold text-ink transition-colors duration-[250ms] ease-smooth hover:border-white/25 hover:bg-white/15 [@media(any-pointer:coarse)]:min-h-11"
            >
              <RotateCcw size={14} aria-hidden="true" />
              {showFinishedBanner ? "Watch again" : "Restart from beginning"}
            </button>
            {showFinishedBanner && nextTarget && (
              <button
                type="button"
                onClick={() =>
                  navigateEpisode(nextTarget.season, nextTarget.episode)
                }
                className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-canvas transition-colors duration-[250ms] ease-smooth hover:bg-white/85 [@media(any-pointer:coarse)]:min-h-11"
              >
                <SkipForward size={14} aria-hidden="true" />
                Next episode
              </button>
            )}
            {!showFinishedBanner && (
              <button
                type="button"
                onClick={() => setDismissedResumeKey(progress.sessionKey)}
                aria-label="Dismiss resume notice"
                className="grid size-9 shrink-0 place-items-center rounded-full border border-hairline text-ink-dim transition-colors duration-[250ms] ease-smooth hover:border-white/25 hover:text-ink [@media(any-pointer:coarse)]:size-11"
              >
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        <div className="mt-2 [@media(any-pointer:coarse)]:mt-1.5">
          {activeProvider ? (
            <TheaterPlayer
              key={progress.sessionKey}
              onReload={progress.reload}
              src={playerSrc}
              frameTitle={frameTitle}
              providerName={activeProvider.name}
              reloadSignal={progress.restartNonce}
              alternates={orderedProviders
                .filter((provider) => provider.id !== activeProvider.id)
                .slice(0, 4)
                .map((provider) => ({ id: provider.id, name: provider.name }))}
              onSelectAlternate={(id) => switchProvider(id)}
              onNextServer={
                orderedProviders.length > 1 ? cycleNextServer : undefined
              }
              resumeSeconds={progress.resumeSeconds}
              onPositionReport={progress.reportPosition}
              ambientColor={ambientColor}
              dimmed={cinemaDim}
              sandboxed={
                !(compatibilityMode || (activeProvider.sandboxBypass ?? false))
              }
            />
          ) : (
            <div className="material-card flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-hero text-center">
              <p className="font-display text-lg font-bold text-ink">
                No streaming source is enabled.
              </p>
              <p className="text-sm text-ink-dim">
                Enable a provider in Sources to start watching.
              </p>
              <button
                type="button"
                onClick={() => setSourcesOpen(true)}
                className="mt-1 rounded-ctl bg-accent px-4 py-2 text-sm font-semibold text-canvas [@media(any-pointer:coarse)]:min-h-11"
              >
                Open sources
              </button>
            </div>
          )}
        </div>
        {details && activeProvider && (
          <PlaybackMarker
            key={progress.sessionKey}
            episode={mediaType === "tv" ? `S${season} E${episode}` : null}
            status={progress.status}
            saved={progress.savedSeconds}
            duration={durationHintSeconds}
            save={progress.saveBookmark}
          />
        )}
      </div>

      <motion.div
        animate={{ opacity: cinemaDim ? 0.25 : 1 }}
        transition={{ duration: 0.35, ease: EXPO_OUT }}
        className={`relative ${isCoarsePointer ? "mt-3" : "mt-6"}`}
      >
        {ambientColor && (
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.1 }}
            transition={{ duration: 0.75, ease: EXPO_OUT }}
            className={`pointer-events-none absolute -top-24 bottom-0 -z-10 ${
              isCoarsePointer ? "inset-x-0" : "-inset-x-16"
            }`}
            style={{
              background: `radial-gradient(60% 60% at 20% 0%, ${ambientColor} 0%, transparent 70%)`,
              filter: "blur(110px)",
            }}
          />
        )}

        {detailsQuery.isPending && (
          <div className="space-y-4" aria-hidden="true">
            <div className="shimmer h-8 w-64 rounded-ctl" />
            <div className="shimmer h-4 w-80 rounded-ctl" />
            <div className="shimmer h-40 rounded-card" />
          </div>
        )}

        {detailsQuery.isError && (
          <div className="rounded-card border border-hairline bg-surface p-6">
            <p className="font-display text-lg font-bold text-ink">
              Details could not be loaded.
            </p>
            <p className="mt-2 text-sm text-ink-dim">
              {detailsQuery.error.message}
            </p>
            <button
              type="button"
              onClick={() => detailsQuery.refetch()}
              className="mt-4 rounded-ctl bg-accent px-4 py-2 text-sm font-semibold text-canvas [@media(any-pointer:coarse)]:min-h-11"
            >
              Try again
            </button>
          </div>
        )}

        {details && (
          <motion.div variants={stagger} initial="hidden" animate="show">
            <motion.div
              variants={rise}
              className="flex flex-wrap items-start justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <h1 className="catalogue-title">
                  {details.title || "Unknown title"}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-sm text-ink-dim">
                  {details.voteAverage > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white/5 px-2.5 py-0.5 text-xs font-semibold text-emerald">
                      <Star
                        size={12}
                        aria-hidden="true"
                        className="fill-current"
                      />
                      {details.voteAverage.toFixed(1)}
                    </span>
                  )}
                  {metaParts.length > 0 && <span>{metaParts.join(" · ")}</span>}
                </div>
                {details.tagline && (
                  <p className="mt-1.5 text-sm italic text-ink-dim">
                    {details.tagline}
                  </p>
                )}
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94, transition: SPRING_SNAPPY }}
                aria-pressed={isInWatchlist}
                aria-label={
                  isInWatchlist
                    ? `Remove ${details.title} from My List`
                    : `Add ${details.title} to My List`
                }
                onClick={() =>
                  toggleWatchlist({
                    id: details.id,
                    mediaType: details.mediaType,
                    title: details.title,
                    overview: details.overview,
                    posterPath: details.posterPath,
                    backdropPath: details.backdropPath,
                    voteAverage: details.voteAverage,
                    releaseYear: details.releaseYear,
                  })
                }
                className="flex h-11 shrink-0 items-center gap-2 rounded-lg border-2 border-white/50 bg-white/5 px-4 text-sm font-semibold text-ink transition-colors duration-[250ms] ease-smooth hover:border-white hover:bg-white/10"
              >
                {isInWatchlist ? (
                  <Check size={18} aria-hidden="true" />
                ) : (
                  <Plus size={18} aria-hidden="true" />
                )}
                <span>{isInWatchlist ? "In My List" : "My List"}</span>
              </motion.button>
            </motion.div>

            <motion.div
              variants={rise}
              role="tablist"
              aria-label="About this title"
              className="material-card mt-4 flex w-max gap-0.5 rounded-ctl p-0.5 max-lg:max-w-full max-lg:overflow-x-auto"
            >
              {tabs.map((tab, index) => {
                const selected = tab === activeTab;
                return (
                  <button
                    key={tab}
                    ref={(node) => {
                      tabRefs.current[index] = node;
                    }}
                    type="button"
                    role="tab"
                    id={`${tabIdBase}-tab-${tab}`}
                    aria-selected={selected}
                    aria-controls={`${tabIdBase}-panel-${tab}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveTab(tab)}
                    onKeyDown={(event) => onTabKeyDown(event, index)}
                    className="relative rounded-ctl px-3.5 py-1.5 text-sm transition-colors duration-[250ms] ease-in-out [@media(any-pointer:coarse)]:flex [@media(any-pointer:coarse)]:min-h-11 [@media(any-pointer:coarse)]:items-center [@media(any-pointer:coarse)]:justify-center [@media(any-pointer:coarse)]:px-4"
                  >
                    {selected && (
                      <motion.span
                        layoutId="watch-tab-active"
                        aria-hidden="true"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-ctl bg-surface-2"
                      />
                    )}
                    <span
                      className={`relative ${
                        selected ? "text-ink" : "text-ink-dim hover:text-ink"
                      }`}
                    >
                      {TAB_LABELS[tab]}
                    </span>
                  </button>
                );
              })}
            </motion.div>

            <motion.div
              variants={rise}
              role="tabpanel"
              id={`${tabIdBase}-panel-${activeTab}`}
              aria-labelledby={`${tabIdBase}-tab-${activeTab}`}
              tabIndex={0}
              className="material-card mt-3 rounded-hero p-4 md:p-6"
            >
              {activeTab === "episodes" && mediaType === "tv" && (
                <EpisodeList
                  key={season}
                  tvId={id}
                  seasons={details.seasons}
                  activeSeason={season}
                  activeEpisode={episode}
                  onNavigate={navigateEpisode}
                />
              )}
              {activeTab === "cast" && (
                <>
                  {details.cast.length > 0 ? (
                    <CastScroller cast={details.cast} />
                  ) : (
                    <p className="text-sm text-ink-dim">
                      No cast is listed for this title yet.
                    </p>
                  )}
                </>
              )}
              {activeTab === "similar" && (
                <>
                  {details.similar.length === 0 &&
                    !detailsQuery.isRefetching && (
                      <p className="text-sm text-ink-dim">
                        TMDB lists no similar titles for this one yet.
                      </p>
                    )}
                  <MediaRow
                    title="More like this"
                    items={details.similar}
                    loading={detailsQuery.isPending}
                    error={
                      detailsQuery.error ? detailsQuery.error.message : null
                    }
                    hideWhenEmpty
                  />
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
