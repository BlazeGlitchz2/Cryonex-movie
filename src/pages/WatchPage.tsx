import { RedlineMenu } from "../components/shell/RedlineCommands";
import { useSiteStyle } from "../components/shell/siteStyleContext";
import { watchReturnPath } from "../components/shared/catalogueUtils";
import { PlaybackMarker } from "../components/watch/PlaybackMarker";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { TheaterIcon } from "../components/watch/TheaterIcon";
import { Signature } from "../components/shell/Signature";
import "../components/watch/theater.css";
import "../components/watch/theater-themes.css";
import {
  fetchMediaDetails,
  fetchSeasonEpisodes,
  tmdbImageUrl,
} from "../services/tmdb";
import { relatedPicks } from "../services/recommendations";
import { buildProviderUrl } from "../types/media";
import type { MediaType } from "../types/media";
import { useAppStore } from "../store/useAppStore";
import { useAppearanceStore } from "../store/useAppearanceStore";
import { useProfileStore } from "../store/useProfileStore";
import { failureCopy, nextRecovery, usableUrl, type Recovery, type SourceFailure } from "../services/playbackRecovery";
import { useToastStore } from "../store/useToastStore";
import { useUIStore } from "../store/useUIStore";
import { useWatchProgressTracking } from "../hooks/useWatchProgressTracking";
import {
  applyResumeParam,
  formatPlaybackTime,
  episodeProgressKey,
  RESUME_MIN_SECONDS,
} from "../services/watchProgress";
import TmdbImage from "../components/shared/TmdbImage";
import TheaterPlayer, { type PlaybackState } from "../components/watch/TheaterPlayer";
import WatchParty from "../components/watch/WatchParty";
import EpisodeList from "../components/watch/EpisodeList";
import { recordRecentServer } from "../services/recentServers";
import { orderByPrimary } from "../services/serverOrder";
import { useServerPreconnect } from "../hooks/useServerPreconnect";
import { useAverageColor } from "../components/watch/useAverageColor";

const QUERY_OPTIONS = {
  staleTime: 5 * 60 * 1000,
  refetchOnWindowFocus: false,
} as const;

type TabKey = "episodes" | "about" | "cast" | "similar";

const TAB_LABELS: Record<TabKey, string> = {
  episodes: "Episodes",
  about: "About",
  cast: "Cast",
  similar: "Similar",
};

function Synopsis({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const measure = () => setClipped(el.scrollHeight > el.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [text, open]);

  return (
    <div className="booth-synopsis">
      <p ref={ref} id={id} data-open={open}>{text}</p>
      {(clipped || open) && (
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Full synopsis"}
        </button>
      )}
    </div>
  );
}

export default function WatchPage() {
  const redline = useSiteStyle() === "redline";
  const params = useParams<{ id?: string; mediaType?: string }>();
  const location = useLocation();
  const backTo = watchReturnPath(location.state?.from);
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
  const profileId = useProfileStore((state) => state.activeProfileId);
  const autoRecovery = useAppearanceStore((state) => state.autoServerRecovery);
  const setAutoRecovery = useAppearanceStore((state) => state.setAutoServerRecovery);
  const [recovery, setRecovery] = useState<Recovery | null>(null);
  const setActiveProvider = useAppStore((state) => state.setActiveProvider);
  const cinema = useAppStore((state) => state.cinema);
  const [cinemaDim, setDim] = useState(cinema.dim);
  const isInWatchlist = useAppStore((state) =>
    state.isInWatchlist(id, mediaType),
  );
  const toggleWatchlist = useAppStore((state) => state.toggleWatchlist);
  const compatibilityMode = useAppearanceStore(
    (state) => state.compatibilityMode,
  );
  const setCommandOpen = useUIStore((s) => s.setCommandOpen);
  const openDetail = useUIStore((s) => s.openDetail);
  const setSourcesOpen = useUIStore((state) => state.setSourcesOpen);
  const pushToast = useToastStore((state) => state.pushToast);

  const [partySource, setPartySource] = useState<{ session: string; video: HTMLVideoElement } | null>(null);
  const [widthOverride, setWidthOverride] = useState<boolean | null>(null);
  const [playback, setPlayback] = useState<{ session: string; state: PlaybackState }>();
  const focusPlayer = useRef(false);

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

  const orderedProviders = orderByPrimary(providers.filter((provider) => provider.enabled))
    .map((provider) => ({ provider, url: usableUrl(buildProviderUrl(provider, mediaType, id, season, episode)) }))
    .flatMap(({ provider, url }) => url ? [{ ...provider, url }] : []);
  const preferred = orderedProviders.find((provider) => provider.id === activeProviderId) ?? orderedProviders[0];
  const progressKey = episodeProgressKey(mediaType, id, mediaType === "tv" ? season : null, mediaType === "tv" ? episode : null);
  const recoveryKey = JSON.stringify([profileId, progressKey, preferred?.id]);
  const activeRecovery = recovery?.key === recoveryKey ? recovery : null;
  if (recovery && !activeRecovery) setRecovery(null);
  const activeProvider = orderedProviders.find((provider) => provider.id === activeRecovery?.providerId) ?? preferred;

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
    handoffSeconds: activeRecovery?.providerId === activeProvider?.id ? activeRecovery?.position : undefined,
  });
  const duration = useAppStore((s) => s.episodeProgress[progressKey]?.durationSeconds) ?? durationHintSeconds;
  useEffect(() => {
    if (!focusPlayer.current) return;
    document.querySelector<HTMLElement>("#watch-heading")?.focus({ preventScroll: true });
    focusPlayer.current = false;
  }, [season, episode]);

  const session = progress.sessionKey;
  const state = playback?.session === session ? playback.state : null;
  const partyVideo = partySource?.session === session ? partySource.video : null;
  const onPartyVideo = useCallback((video: HTMLVideoElement | null) => {
    setPartySource((current) => video ? { session, video } : current?.session === session ? null : current);
  }, [session]);
  const onPlayback = useCallback((value: PlaybackState) => {
    setPlayback((last) => last?.session === session && last.state === value
      ? last : { session, state: value });
  }, [session]);
  const wideTheater = widthOverride ?? (cinema.width === "wide" ||
    (cinema.width === "auto" && state === "playing"));
  const toggleWidth = () => setWidthOverride(!wideTheater);

  const playerSrc = activeProvider ? applyResumeParam(activeProvider.url, progress.resumeSeconds) : "";

  const onSourceFailure = (failure: SourceFailure) => {
    if (!activeProvider) return;
    const position = progress.getCurrentPosition();
    progress.flush(true);
    setRecovery((before) => nextRecovery(before, recoveryKey, session, activeProvider, failure,
      position, orderedProviders, autoRecovery && navigator.onLine));
  };
  const reloadSource = () => {
    if (!activeProvider) return;
    setRecovery({
      key: recoveryKey, providerId: activeProvider.id, position: progress.getCurrentPosition(),
      failed: [], switches: 0, stopped: false, lastSession: "",
    });
    progress.reload();
  };

  const switchProvider = (providerId: string) => {
    const target = orderedProviders.find((provider) => provider.id === providerId);
    if (!activeProvider || !target) return;
    if (target.id === activeProvider.id && !activeRecovery) return;
    const position = progress.getCurrentPosition();
    progress.flush(true);
    setRecovery({
      key: JSON.stringify([profileId, progressKey, target.id]), providerId: target.id,
      position, failed: [], switches: 0, stopped: false, lastSession: "",
    });
    setActiveProvider(target.id);
    recordRecentServer(target.id);
    if (target.id === activeProvider.id && activeRecovery?.stopped) progress.reload();
    if (position >= RESUME_MIN_SECONDS && target.id !== activeProvider.id) {
      pushToast({ title: `Requested ${formatPlaybackTime(position)} on ${target.name}` });
    }
  };

  const cycleNextServer = () => {
    if (orderedProviders.length < 2 || !activeProvider) return;
    const index = orderedProviders.findIndex((provider) => provider.id === activeProvider.id);
    switchProvider(orderedProviders[(index + 1) % orderedProviders.length].id);
  };

  const selectedEpisode = episodesQuery.data?.find((e) => e.episodeNumber === episode);
  const ambientSource = selectedEpisode?.stillPath ?? details?.backdropPath ?? details?.posterPath ?? null;
  const ambientColor = useAverageColor(
    ambientSource ? tmdbImageUrl(ambientSource, "w500") : null,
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

  const nextEpisode = nextTarget?.season === season
    ? episodesQuery.data?.find((e) => e.episodeNumber === nextTarget.episode)
    : undefined;
  const prior = episodesQuery.data?.filter((e) => e.episodeNumber < episode)
    .sort((a, b) => b.episodeNumber - a.episodeNumber)[0];
  const previousSeason = details?.seasons.filter((s) => s.seasonNumber < season &&
    s.episodeCount > 0 && s.seasonNumber > 0).sort((a, b) => b.seasonNumber - a.seasonNumber)[0];
  const previousTarget = !selectedEpisode ? null : prior ? { season, episode: prior.episodeNumber }
    : previousSeason ? { season: previousSeason.seasonNumber, episode: previousSeason.episodeCount } : null;

  const navigateEpisode = (nextSeason: number, nextEpisode: number) => {
    progress.flush(true);
    focusPlayer.current = true;
    setSearchParams({
      season: String(nextSeason),
      episode: String(nextEpisode),
    }, { state: { from: backTo } });
    document.getElementById("canvas-scroll")?.scrollTo({ top: 0 });
  };

  const tabs: TabKey[] =
    mediaType === "tv" ? ["episodes", "cast", "similar"] : ["about", "cast", "similar"];
  const defaultTab: TabKey = mediaType === "tv" ? "episodes" : "about";
  const mediaKey = `${mediaType}-${id}`;
  const [tabSelection, setTabSelection] = useState<{
    key: string;
    tab: TabKey;
  }>({ key: mediaKey, tab: defaultTab });
  const activeTab: TabKey =
    tabSelection.key === mediaKey && tabs.includes(tabSelection.tab)
      ? tabSelection.tab
      : defaultTab;
  const hidden = useAppStore((s) => s.taste.hidden);
  const related = useMemo(() => activeTab === "similar" && details
    ? relatedPicks(details, hidden) : [], [activeTab, details, hidden]);
  const setActiveTab = (tab: TabKey) =>
    setTabSelection({ key: mediaKey, tab });
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const onTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 :
      (index + direction + tabs.length) % tabs.length;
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

  const series = mediaType === "tv";
  const chapter = series ? `S${season} E${episode}` : null;
  const frameTitle = [`Watching ${details?.title || "this title"}`, chapter].filter(Boolean).join(", ");
  const headline = series ? selectedEpisode?.name || `Episode ${episode}` : details?.title;
  const nextTitle = nextTarget
    ? nextEpisode?.name || `Season ${nextTarget.season}, episode ${nextTarget.episode}`
    : "No next episode";
  const information = details && (
    <div className="booth-information">
      {details.voteAverage > 0 && <span><Star size={13} fill="currentColor" aria-hidden />{details.voteAverage.toFixed(1)}</span>}
      <span>{metaParts.join(" · ")}</span>
    </div>
  );

  return (
    <div className="booth" data-dim={cinemaDim} data-playing={state === "playing"} data-wide={wideTheater} data-native={"__TAURI_INTERNALS__" in window}>
      {details?.backdropPath && (
        <TmdbImage path={details.backdropPath} size="w780" width={780} height={439} alt=""
          className="booth-art" fallback={null} fetchPriority="low" />
      )}
      {ambientColor && !cinemaDim && <div aria-hidden className="booth-wash" style={{ backgroundColor: ambientColor }} />}
      <header className="booth-head" data-tauri-drag-region>
        <Link to={backTo} aria-label="Back to browse" title="Back to browse" className="booth-back">
          <TheaterIcon command="back" size={20} /><Signature />
        </Link>
        <div className="booth-heading">
          <h1 id="watch-heading" tabIndex={-1} title={details?.title} aria-live="polite">
            {details?.title || (detailsQuery.isPending ? "Opening theater…" : "Theater")}
            {chapter && <span>{chapter}</span>}
          </h1>
        </div>
        <div className="booth-actions">
          {redline && <RedlineMenu />}
          {details && (
            <button type="button" className="booth-ctl booth-save" aria-pressed={isInWatchlist}
              aria-label={isInWatchlist ? `Remove ${details.title} from My List` : `Add ${details.title} to My List`}
              onClick={() => {
                const { title, overview, posterPath, backdropPath, voteAverage, releaseYear } = details;
                toggleWatchlist({ id, mediaType, title, overview, posterPath, backdropPath, voteAverage, releaseYear });
                pushToast({ title: isInWatchlist ? "Removed from My List" : "Saved to My List" });
              }}>
              {isInWatchlist ? <TheaterIcon command="saved" size={17} /> : <TheaterIcon command="add" size={17} />}
              <span>{isInWatchlist ? "In My List" : "My List"}</span>
            </button>
          )}
          <button type="button" className="booth-icon" aria-label="Open search" title="Search" onClick={() => setCommandOpen(true)}><TheaterIcon command="search" size={19} /></button>
          <Link to="/settings" className="booth-icon" aria-label="Open settings" title="Settings"><TheaterIcon command="settings" size={19} /></Link>
        </div>
      </header>

      <div className="booth-layout">
        <div className="booth-main">
          {activeProvider ? (
            <TheaterPlayer
              key={`player:${progress.sessionKey}`}
              onReload={reloadSource}
              onSourceFailure={onSourceFailure}
              activeProviderId={activeProvider.id}
              eligibleProviderIds={orderedProviders.map((provider) => provider.id)}
              src={playerSrc}
              frameTitle={frameTitle}
              providerName={activeProvider.name}
              onSelectProvider={switchProvider}
              onNextServer={orderedProviders.length > 1 ? cycleNextServer : undefined}
              resumeSeconds={progress.resumeSeconds}
              onPositionReport={progress.reportPosition}
              dimmed={cinemaDim}
              wide={wideTheater}
              onToggleWide={toggleWidth}
              onPlayback={onPlayback}
              onNativeVideo={onPartyVideo}
              onToggleLights={() => setDim(!cinemaDim)}
              sandboxed={!(compatibilityMode || (activeProvider.sandboxBypass ?? false))}
            />
          ) : (
            <div className="booth-empty">
              <p>{providers.some((provider) => provider.enabled) ? "No enabled source has a valid player link." : "No streaming source is enabled."}</p>
              <button type="button" className="booth-ctl" onClick={() => setSourcesOpen(true)}>Open sources</button>
            </div>
          )}

          {activeProvider && <div className="booth-recovery">
            <label className="booth-recovery-toggle">
              <input type="checkbox" checked={autoRecovery} onChange={(event) => setAutoRecovery(event.currentTarget.checked)} />
              Auto-switch servers
            </label>
            {activeRecovery?.failed.length ? <div className="booth-recovery-status" role="status">
              {activeRecovery.stopped ? <p>{autoRecovery ? "Automatic recovery stopped." : "Auto-switch is off."} Retry or choose another server.</p>
                : <p>Switched to <strong>{activeProvider.name}</strong>{activeRecovery.position >= RESUME_MIN_SECONDS
                  ? ` · resume requested at ${formatPlaybackTime(activeRecovery.position)}` : ""}.</p>}
              <details><summary>Servers tried</summary><ul>{activeRecovery.failed.map((attempt) =>
                <li key={attempt.id}>{providers.find((p) => p.id === attempt.id)?.name ?? "Previous server"} {failureCopy[attempt.failure]}.</li>
              )}</ul></details>
            </div> : <p className="booth-recovery-hint">If an embedded player shows its own error, use Next server.</p>}
          </div>}
          <WatchParty key={progressKey} video={partyVideo}
            media={{ type: mediaType, id, season: series ? season : null, episode: series ? episode : null }} />
        </div>
        <section className="booth-program" aria-label={series ? "Episode details" : "Movie details"}>
          {detailsQuery.isPending && <div role="status" className="shimmer mt-4 h-16 rounded-ctl" aria-label="Loading details" />}
          {detailsQuery.isError && <div role="alert" className="booth-notice">
            <p>Details couldn't load. {detailsQuery.error.message}</p>
            <button className="booth-ctl" type="button" disabled={detailsQuery.isRefetching}
              onClick={() => void detailsQuery.refetch()}>{detailsQuery.isRefetching ? "Retrying…" : "Try again"}</button>
          </div>}

          <div className="booth-current">
            {!series && details && <span className="booth-format">Movie</span>}
            {series && <div className="booth-chapter-id">
              <span>Season {season}</span>
              <span>Episode {episode}</span>
              {selectedEpisode?.runtime ? <span>{selectedEpisode.runtime} min</span> : null}
            </div>}
            <h2 id="booth-title">{headline}</h2>
            {!series && information}
            {state === "paused" && <span className="booth-paused">Paused</span>}
          </div>
          {series && selectedEpisode?.overview && (
            <Synopsis key={progressKey} text={selectedEpisode.overview} />
          )}
          {!series && details?.tagline && <p className="booth-tagline">{details.tagline}</p>}
          {details && activeProvider && <PlaybackMarker
            key={`bookmark:${progress.sessionKey}`}
            requested={progress.resumeSeconds}
            status={progress.status}
            saved={progress.savedSeconds}
            duration={duration}
            restart={() => {
              if (progress.restartFromBeginning()) {
                setRecovery((prior) => prior ? { ...prior, position: 0, failed: [], switches: 0, stopped: false, lastSession: "" } : prior);
              }
            }}
            reload={reloadSource}
            save={progress.saveBookmark}
          />}
          {series && (
            <div className="booth-steps" role="group" aria-label="Episode navigation">
              <button type="button" className="booth-icon" aria-label="Previous Episode"
                disabled={!previousTarget || episodesQuery.isPending}
                title={previousTarget ? `Previous: S${previousTarget.season} E${previousTarget.episode}` : "No previous episode"}
                onClick={() => previousTarget && navigateEpisode(previousTarget.season, previousTarget.episode)}>
                <TheaterIcon command="previous" size={17} solid />
              </button>
              <button type="button" className="booth-next" aria-label="Next Episode"
                aria-describedby={tabIdBase + "-next"}
                disabled={!nextTarget || episodesQuery.isPending}
                title={nextTarget ? `Next: S${nextTarget.season} E${nextTarget.episode}` : "No next episode"}
                onClick={() => nextTarget && navigateEpisode(nextTarget.season, nextTarget.episode)}>
                {nextEpisode?.stillPath && (
                  <TmdbImage path={nextEpisode.stillPath} size="w342" width={128} height={72} alt="" fallback={null} />
                )}
                <span>
                  {nextTarget && <small>Up next · S{nextTarget.season} E{nextTarget.episode}</small>}
                  <b id={tabIdBase + "-next"}>{episodesQuery.isPending ? "Loading episodes…" : nextTitle}</b>
                </span>
                <TheaterIcon command="next" size={18} solid />
              </button>
            </div>
          )}
        </section>
        {details && <aside className="booth-rail" aria-label="Title guide">
          <div role="tablist" aria-label="About this title" className="booth-tabs">
            {tabs.map((tab, index) => (
              <button
                key={tab} ref={(node) => { tabRefs.current[index] = node; }} type="button"
                role="tab" id={`${tabIdBase}-tab-${tab}`} aria-selected={tab === activeTab}
                aria-controls={`${tabIdBase}-panel`} tabIndex={tab === activeTab ? 0 : -1}
                onClick={() => setActiveTab(tab)} onKeyDown={(event) => onTabKeyDown(event, index)}>
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`${tabIdBase}-panel`} aria-labelledby={`${tabIdBase}-tab-${activeTab}`} tabIndex={0}
            className="booth-panel" key={activeTab}>
            {activeTab === "episodes" && series && (
              <EpisodeList key={`${season}:${episode}`} tvId={id} seasons={details.seasons} activeSeason={season}
                activeEpisode={episode} onNavigate={navigateEpisode} />
            )}
            {activeTab === "about" && (
              <div className="booth-about">
                {details.posterPath && <TmdbImage path={details.posterPath} size="w342" alt="" width={342} height={513} />}
                <div>
                  <h2>{details.title}</h2>
                  {information}
                </div>
                <p>{details.overview || "There’s no synopsis for this movie yet."}</p>
              </div>
            )}
            {activeTab === "cast" && (
              <div className="booth-cast">
                {!details.cast.length && <p className="booth-hint">No cast is listed for this title yet.</p>}
                {details.cast.map((member) => (
                  <figure key={member.id}>
                    <TmdbImage path={member.profilePath} size="w342" width={66} height={66} alt=""
                      fallback={<span>{member.name.charAt(0)}</span>} />
                    <figcaption><b>{member.name}</b>{member.character && <span>{member.character}</span>}</figcaption>
                  </figure>
                ))}
              </div>
            )}
            {activeTab === "similar" && (
              <div className="booth-similar">
                {!related.length && <p className="booth-hint">No related titles are listed yet.</p>}
                {related.map(({ item, reason }) => (
                  <button type="button" key={`${item.mediaType}-${item.id}`}
                    aria-label={`Open details for ${item.title}`}
                    onClick={() => openDetail({ mediaType: item.mediaType, id: item.id })}>
                    <TmdbImage path={item.backdropPath ?? item.posterPath} size="w342" width={342} height={192}
                      alt="" fallback={<span />} />
                    <span><b>{item.title}</b><span>{item.releaseYear ?? (item.mediaType === "tv" ? "Series" : "Movie")} · {reason}</span></span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>}
      </div>
    </div>
  );
}
