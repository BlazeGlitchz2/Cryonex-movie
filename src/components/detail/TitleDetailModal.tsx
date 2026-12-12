import { buildWatchPath, queryErrorMessage, standardQueryOptions } from "../shared/catalogueUtils";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import type { Variants } from "framer-motion";
import { FastAverageColor } from "fast-average-color";
import {
  Check,
  ChevronDown,
  Play,
  Plus,
  ArrowLeft,
  Clapperboard,
  Star,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  BACKDROP_FADE,
  EXPO_IN,
  EXPO_OUT,
  SPRING_CARD,
  SPRING_SNAPPY,
  dialogVariants,
} from "../../services/motion";
import {
  fetchMediaDetails,
  fetchSeasonEpisodes,
  tmdbImageUrl,
} from "../../services/tmdb";
import {
  episodeProgressKey,
  formatPlaybackTime,
  formatTimeLeft,
  progressFraction,
  RESUME_MIN_SECONDS,
} from "../../services/watchProgress";
import { useAppStore } from "../../store/useAppStore";
import { useUIStore } from "../../store/useUIStore";
import type {
  Episode,
  MediaDetails,
  MediaItem,
  MediaType,
  Season,
  Video,
} from "../../types/media";

import { TitleArt } from "../shared/TitleArt";
import CastScroller from "../watch/CastScroller";
import { SavedEpisodes } from "../shared/SavedEpisodes";
import { ServerDropdown } from "../shared/ServerDropdown";
import TmdbImage from "../shared/TmdbImage";

const FLOATING_CONTROL =
  "grid size-10 shrink-0 place-items-center rounded-full border-2 border-white/50 bg-black/60 text-ink backdrop-blur-md transition-colors duration-250 ease-in-out hover:border-white hover:bg-black/80 max-lg:size-11 [@media(pointer:coarse)]:size-11";

const fac = new FastAverageColor();

const sectionStagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055 } },
};

const sectionRise: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.34, ease: EXPO_OUT } },
};

// hero-area controls cascade in behind the panel rise
const controlsStagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.06 } },
};

const controlsRise: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.34, ease: EXPO_OUT } },
};

interface DetailTarget {
  id: number;
  mediaType: MediaType;
}

function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (hours === 0) return `${remaining}m`;
  if (remaining === 0) return `${hours}h`;
  return `${hours}h ${remaining}m`;
}

function pickTrailer(videos: Video[]): string | null {
  const youtube = videos.filter((video) => video.site === "YouTube");
  return (
    youtube.find((video) => video.type === "Trailer" && video.official)?.key ??
    youtube.find((video) => video.type === "Trailer")?.key ??
    null
  );
}

function useAmbientColor(imageUrl: string | null): string | null {
  const [color, setColor] = useState<string | null>(null);
  useEffect(() => {
    if (!imageUrl) return;
    let cancelled = false;
    fac
      .getColorAsync(imageUrl, { crossOrigin: "anonymous" })
      .then((result) => {
        if (!cancelled) setColor(result.rgb);
      })
      .catch(() => {
        // ambient tint is decorative, so a blocked CORS sample is skipped silently
      });
    return () => {
      cancelled = true;
    };
  }, [imageUrl]);
  return color;
}

function EpisodeRow({
  episode,
  onPlay,
  savedPositionSeconds,
  savedDurationSeconds,
  savedFinished,
}: {
  episode: Episode;
  onPlay: (episodeNumber: number) => void;
  savedPositionSeconds?: number;
  savedDurationSeconds?: number | null;
  savedFinished?: boolean;
}) {
  const metaParts = [
    episode.runtime !== null ? `${episode.runtime} min` : null,
    episode.airDate ? episode.airDate.slice(0, 4) : null,
  ].filter((part): part is string => part !== null);
  const durationSeconds =
    savedDurationSeconds ?? (episode.runtime ? episode.runtime * 60 : null);
  const fraction = progressFraction(savedPositionSeconds, durationSeconds);
  const timeLeft = formatTimeLeft(savedPositionSeconds, durationSeconds);
  const hasSavedPosition = (savedPositionSeconds ?? 0) >= RESUME_MIN_SECONDS;
  return (
    <motion.button
      data-action="episode"
      type="button"
      onClick={() => onPlay(episode.episodeNumber)}
      aria-label={
        savedFinished
          ? `Play again ${episode.name || `episode ${episode.episodeNumber}`}, finished`
          : hasSavedPosition
            ? `Resume ${episode.name || `episode ${episode.episodeNumber}`} at ${formatPlaybackTime(savedPositionSeconds)}`
            : `Play ${episode.name || `episode ${episode.episodeNumber}`}`
      }
      whileHover={{ y: -3, transition: SPRING_CARD }}
      className="material-card group flex w-full gap-3 rounded-card p-2.5 text-left transition-colors duration-250 ease-in-out hover:border-white/15"
    >
      <div className="relative aspect-video w-[32%] max-w-[140px] shrink-0 self-start overflow-hidden rounded-ctl bg-surface-2">
        {episode.stillPath ? (
          <TmdbImage
            path={episode.stillPath}
            size="w342"
            width={342}
            height={192}
            alt=""
            className="h-full w-full object-cover transition-transform duration-350 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:scale-[1.04]"
          />
        ) : (
          <div className="grid size-full place-items-center text-sm text-ink-dim" aria-hidden="true">E{episode.episodeNumber}</div>
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 grid place-items-center bg-black/45 opacity-0 transition-opacity duration-250 ease-in-out group-hover:opacity-100"
        >
          <span className="grid size-9 place-items-center rounded-full bg-white text-black">
            <Play size={16} className="fill-current" />
          </span>
        </div>
        {savedFinished && (
          <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-emerald text-canvas">
            <Check size={13} aria-hidden="true" />
          </span>
        )}
        {fraction !== null && !savedFinished && (
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-1 bg-black/60"
          >
            <span
              className="block h-full bg-white"
              style={{ width: `${Math.round(fraction * 100)}%` }}
            />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 py-0.5">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-sm font-semibold text-ink">
            {episode.episodeNumber}
          </span>
          <span className="truncate text-sm text-ink">
            {episode.name || `Episode ${episode.episodeNumber}`}
          </span>
        </div>
        {metaParts.length > 0 && (
          <p className="mt-1 text-xs text-ink-dim">{metaParts.join(" · ")}</p>
        )}
        {savedFinished ? (
          <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-emerald">
            <Check size={11} aria-hidden="true" />
            Finished
          </p>
        ) : hasSavedPosition ? (
          <p className="mt-1 text-[11px] font-medium text-ink-dim">
            Resume at {formatPlaybackTime(savedPositionSeconds)}
            {timeLeft ? ` · ${timeLeft}` : ""}
          </p>
        ) : null}
        {episode.overview && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-dim">
            {episode.overview}
          </p>
        )}
      </div>
    </motion.button>
  );
}

function EpisodesSection({
  tvId,
  seasons,
  onPlay,
}: {
  tvId: number;
  seasons: Season[];
  onPlay: (season: number, episode: number) => void;
}) {
  const episodeProgress = useAppStore((state) => state.episodeProgress);
  const seasonSelectId = useId();
  const latest = useAppStore((state) => state.continueWatching.find((entry) => entry.mediaType === "tv" && entry.id === tvId));
  const [selectedSeason, setSelectedSeason] = useState(
    seasons.find((s) => s.seasonNumber === latest?.season)?.seasonNumber ??
      seasons.find((s) => s.seasonNumber > 0)?.seasonNumber ?? seasons[0]?.seasonNumber ?? 1,
  );

  const episodesQuery = useQuery({
    queryKey: ["episodes", tvId, selectedSeason],
    queryFn: () => fetchSeasonEpisodes(tvId, selectedSeason),
    ...standardQueryOptions,
  });
  const episodes = episodesQuery.data;

  return (
    <div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-base font-semibold text-ink">
          Episodes
        </h3>
        <div className="relative">
          <select
            id={seasonSelectId}
            aria-label="Season"
            value={selectedSeason}
            onChange={(event) =>
              setSelectedSeason(Number(event.target.value))
            }
            className="appearance-none rounded-ctl border border-hairline bg-surface py-1.5 pl-3 pr-8 text-sm text-ink transition-colors duration-250 ease-in-out hover:bg-surface-2 max-lg:min-h-11 max-lg:text-base [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:text-base"
          >
            {seasons.map((season) => (
              <option key={season.id} value={season.seasonNumber}>
                {season.name || `Season ${season.seasonNumber}`}
              </option>
            ))}
          </select>
          <ChevronDown
            size={14}
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-dim"
          />
        </div>
      </div>

      {episodesQuery.isPending && (
        <div className="mt-4 flex flex-col gap-3" aria-hidden="true">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="material-card flex gap-3 rounded-card p-2.5"
            >
              <div className="shimmer aspect-video w-[140px] shrink-0 rounded-ctl" />
              <div className="flex-1 space-y-2 py-1">
                <div className="shimmer h-3.5 w-3/4 rounded-ctl" />
                <div className="shimmer h-3 w-1/3 rounded-ctl" />
                <div className="shimmer h-3 w-2/3 rounded-ctl" />
              </div>
            </div>
          ))}
        </div>
      )}

      {episodesQuery.isError && (
        <div className="material-card mt-4 rounded-card p-4">
          <p className="text-sm text-ink">
            Episodes could not be loaded. {episodesQuery.error.message}
          </p>
          <button
            data-action="quiet"
            type="button"
            onClick={() => episodesQuery.refetch()}
            className="mt-3 rounded-ctl bg-accent px-4 py-2 text-sm font-semibold text-canvas transition-colors duration-250 ease-in-out hover:bg-white/80"
          >
            Try again
          </button>
        </div>
      )}

      {episodes && episodes.length === 0 && (
        <p className="mt-4 text-sm text-ink-dim">
          TMDB lists no episodes for this season yet.
        </p>
      )}

      {episodes && episodes.length > 0 && (
        <div className="mt-4 flex flex-col gap-3">
          {episodes.map((episode) => {
            const saved =
              episodeProgress[
                episodeProgressKey(
                  "tv",
                  tvId,
                  selectedSeason,
                  episode.episodeNumber,
                )
              ];
            return (
              <EpisodeRow
                key={episode.id}
                episode={episode}
                savedPositionSeconds={saved?.positionSeconds}
                savedDurationSeconds={saved?.durationSeconds}
                savedFinished={saved?.finished}
                onPlay={(episodeNumber) =>
                  onPlay(selectedSeason, episodeNumber)
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function SimilarCard({
  tile,
  onOpen,
}: {
  tile: MediaItem;
  onOpen: (item: MediaItem) => void;
}) {
  const inWatchlist = useAppStore((state) =>
    state.isInWatchlist(tile.id, tile.mediaType),
  );
  const toggleWatchlist = useAppStore((state) => state.toggleWatchlist);

  return (
    <motion.div
      whileHover={{ y: -3, transition: SPRING_CARD }}
      className="detail-related group relative overflow-hidden rounded-card text-left transition-colors duration-250 ease-in-out hover:border-white/15"
    >
      <button
        data-action="tile"
        type="button"
        onClick={() => onOpen(tile)}
        aria-label={`Open details for ${tile.title}`}
        className="block w-full"
      >
        {tile.backdropPath ? (
          <TmdbImage
            path={tile.backdropPath}
            size="w780"
            alt=""
            width={780}
            height={439}
            className="aspect-video w-full bg-surface-2 object-cover transition-transform duration-350 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid aspect-video w-full place-items-center bg-surface-2 p-3 text-center">
            <span className="font-display text-xs leading-snug text-ink-dim">
              {tile.title}
            </span>
          </div>
        )}
        <div className="pt-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-sm font-semibold text-ink">
              {tile.title}
            </p>
            {tile.releaseYear !== null && (
              <span className="shrink-0 text-xs text-ink-dim">
                {tile.releaseYear}
              </span>
            )}
          </div>
          {tile.overview && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-dim">
              {tile.overview}
            </p>
          )}
        </div>
      </button>
      <motion.button
        data-action="save"
        type="button"
        whileTap={{ scale: 0.94, transition: SPRING_SNAPPY }}
        onClick={() =>
          toggleWatchlist({
            id: tile.id,
            mediaType: tile.mediaType,
            title: tile.title,
            overview: tile.overview,
            posterPath: tile.posterPath,
            backdropPath: tile.backdropPath,
            voteAverage: tile.voteAverage,
            releaseYear: tile.releaseYear,
          })
        }
        aria-pressed={inWatchlist}
        aria-label={
          inWatchlist
            ? `Remove ${tile.title} from watchlist`
            : `Add ${tile.title} to watchlist`
        }
        // touch has no hover, so the affordance stays visible on coarse pointers
        className="absolute right-2 top-2 z-10 grid size-10 place-items-center rounded-full border-2 border-white/50 bg-black/60 text-ink opacity-0 backdrop-blur-md transition-[opacity,border-color] duration-250 ease-in-out hover:border-white group-focus-within:opacity-100 group-hover:opacity-100 max-lg:opacity-100 [@media(pointer:coarse)]:size-11 [@media(pointer:coarse)]:opacity-100"
      >
        {inWatchlist ? (
          <Check size={18} aria-hidden="true" />
        ) : (
          <Plus size={18} aria-hidden="true" />
        )}
      </motion.button>
    </motion.div>
  );
}

function SimilarGrid({
  items,
  onOpen,
}: {
  items: MediaItem[];
  onOpen: (item: MediaItem) => void;
}) {
  // 12 tiles keeps the modal scroll finite; TMDB returns up to 20
  const tiles = items.slice(0, 12);
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
      {tiles.map((tile) => (
        <SimilarCard
          key={`${tile.mediaType}-${tile.id}`}
          tile={tile}
          onOpen={onOpen}
        />
      ))}
    </div>
  );
}

function DetailFacts({ details }: { details: MediaDetails }) {
  const duration = details.mediaType === "movie"
    ? details.runtime && formatRuntime(details.runtime)
    : details.numberOfSeasons && `${details.numberOfSeasons} season${details.numberOfSeasons === 1 ? "" : "s"}`;
  return (
    <div className="detail-meta">
      {details.voteAverage > 0 && <span className="inline-flex items-center gap-1.5 font-semibold text-emerald">
        <Star size={14} className="fill-current" aria-hidden />
        {details.voteAverage.toFixed(1)}
      </span>}
      {details.releaseYear && <span>{details.releaseYear}</span>}
      {!!duration && <span>{duration}</span>}
      {details.genres.length > 0 && <span>{details.genres.map((genre) => genre.name).join(" · ")}</span>}
    </div>
  );
}

function DetailBodySkeleton() {
  return (
    <div
      className="grid max-lg:grid-cols-1 max-lg:gap-6 lg:grid-cols-12 lg:gap-8"
      aria-hidden="true"
    >
      <div className="space-y-4 lg:col-span-8">
        <div className="flex gap-2">
          <div className="shimmer h-6 w-16 rounded-full" />
          <div className="shimmer h-6 w-14 rounded-full" />
          <div className="shimmer h-6 w-20 rounded-full" />
        </div>
        <div className="space-y-2">
          <div className="shimmer h-4 w-full rounded-ctl" />
          <div className="shimmer h-4 w-11/12 rounded-ctl" />
          <div className="shimmer h-4 w-2/3 rounded-ctl" />
        </div>
      </div>
      <div className="col-span-4 space-y-2.5 max-lg:col-span-1 lg:col-span-4">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="shimmer h-3.5 w-full rounded-ctl" />
        ))}
      </div>
    </div>
  );
}

function DetailBody({
  details,
  onPlayEpisode,
  onOpenSimilar,
  onServerChange,
}: {
  details: MediaDetails;
  onPlayEpisode: (season: number, episode: number) => void;
  onOpenSimilar: (item: MediaItem) => void;
  onServerChange: (open: boolean) => void;
}) {
  return (
    <motion.div
      variants={sectionStagger}
      initial="hidden"
      animate="show"
      className="space-y-8"
    >
      <motion.div variants={sectionRise} className="detail-summary">
        <div>
          {details.tagline && <h3>{details.tagline}</h3>}
          {details.overview && <p>{details.overview}</p>}
        </div>
        <div className="detail-source">
          {details.status && <span>{details.status}</span>}
          <ServerDropdown side="top" align="end" triggerVariant="overlay" onOpenChange={onServerChange} />
        </div>
      </motion.div>

      {details.mediaType === "tv" && details.seasons.length > 0 && (
        <motion.section variants={sectionRise}>
          <SavedEpisodes tvId={details.id} title={details.title} onResume={onPlayEpisode} />
          <EpisodesSection
            tvId={details.id}
            seasons={details.seasons}
            onPlay={onPlayEpisode}
          />
        </motion.section>
      )}

      {!!details.cast.length && (
        <motion.section className="detail-cast" variants={sectionRise}>
          <h3>Cast</h3>
          <CastScroller cast={details.cast} />
        </motion.section>
      )}
      {details.similar.length > 0 && (
        <motion.section variants={sectionRise}>
          <h3 className="font-display text-base font-semibold text-ink">
            More like this
          </h3>
          <div className="mt-3">
            <SimilarGrid items={details.similar} onOpen={onOpenSimilar} />
          </div>
        </motion.section>
      )}
    </motion.div>
  );
}

function DetailOverlay({
  item,
  onClose,
}: {
  item: DetailTarget;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const openDetail = useUIStore((state) => state.openDetail);
  const itemKey = `${item.mediaType}-${item.id}`;

  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [trail, setTrail] = useState<DetailTarget[]>([]);

  const detailsQuery = useQuery({
    queryKey: ["details", item.mediaType, item.id],
    queryFn: () => fetchMediaDetails(item.mediaType, item.id),
    ...standardQueryOptions,
  });
  const details: MediaDetails | null = detailsQuery.data ?? null;

  const inWatchlist = useAppStore((state) =>
    state.isInWatchlist(item.id, item.mediaType),
  );
  const toggleWatchlist = useAppStore((state) => state.toggleWatchlist);
  const continueEntry = useAppStore((state) =>
    state.continueWatching.find(
      (entry) => entry.id === item.id && entry.mediaType === item.mediaType,
    ),
  );
  const playLabel = continueEntry?.finished
    ? "Play again"
    : (continueEntry?.positionSeconds ?? 0) >= RESUME_MIN_SECONDS
      ? `Resume ${formatPlaybackTime(continueEntry?.positionSeconds)}`
      : "Play";
  const playTimeLeft = formatTimeLeft(
    continueEntry?.positionSeconds,
    continueEntry?.durationSeconds,
  );

  const backdropUrl = details?.backdropPath
    ? tmdbImageUrl(details.backdropPath, "w1280")
    : null;
  // ?fac=1 separates the CORS color sample request from TmdbImage's non-CORS cache entry
  const ambientColor = useAmbientColor(
    backdropUrl ? `${backdropUrl}?fac=1` : null,
  );

  const trailerKey = details ? pickTrailer(details.videos) : null;
  const [trailerLiveKey, setTrailerLiveKey] = useState<string | null>(null);
  const [serverMenuOpen, setServerMenuOpen] = useState(false);
  const trailerLive = !!trailerKey && trailerLiveKey === itemKey;
  const trailerSrc = trailerKey
    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailerKey)}?autoplay=1&mute=1&controls=1&rel=0`
    : null;

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    // the shell owns scrolling, so lock the canvas scroller, not the body
    const canvas = document.getElementById("canvas-scroll");
    const previousOverflow = canvas?.style.overflow ?? "";
    if (canvas) {
      canvas.style.overflow = "hidden";
    }
    return () => {
      if (canvas) {
        canvas.style.overflow = previousOverflow;
      }
      previouslyFocused?.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      // the open server menu owns the first Escape, the modal the second
      if (event.defaultPrevented || serverMenuOpen) {
        return;
      }
      event.preventDefault();
      if (trailerLive) {
        setTrailerLiveKey(null);
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, serverMenuOpen, trailerLive]);

  useEffect(() => {
    // in-place swaps unmount the control that had focus, so park it on the persistent close button
    bodyRef.current?.scrollTo(0, 0);
    closeRef.current?.focus({ preventScroll: true });
  }, [item.id, item.mediaType]);

  const onPanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || serverMenuOpen) {
      return;
    }
    event.preventDefault();
    const focusables = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>(
        "button, input, select, summary, iframe, [href], [tabindex='0']",
      ) ?? [],
    ).filter((el) => !el.hasAttribute("disabled") && el.getClientRects().length > 0);
    if (focusables.length === 0) {
      return;
    }
    const current = focusables.indexOf(
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : focusables[0],
    );
    const next = event.shiftKey
      ? current <= 0
        ? focusables.length - 1
        : current - 1
      : current === -1 || current === focusables.length - 1
        ? 0
        : current + 1;
    focusables[next]?.focus();
  };

  const playNow = useCallback(() => {
    onClose();
    navigate(buildWatchPath(item.mediaType, item.id, continueEntry?.season, continueEntry?.episode));
  }, [item.id, item.mediaType, continueEntry?.season, continueEntry?.episode, navigate, onClose]);

  const playEpisode = useCallback(
    (season: number, episode: number) => {
      onClose();
      navigate(buildWatchPath("tv", item.id, season, episode));
    },
    [item.id, navigate, onClose],
  );

  const openSimilar = useCallback(
    (tile: MediaItem) => {
      setTrailerLiveKey(null);
      setTrail((history) => [...history, item]);
      openDetail({ id: tile.id, mediaType: tile.mediaType });
    },
    [openDetail, item],
  );

  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center overflow-hidden overscroll-contain bg-black/75 backdrop-blur-md"
      variants={BACKDROP_FADE}
      initial="initial"
      animate="animate"
      exit="exit"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="detail-frame">
        <AnimatePresence initial={false}>
          {ambientColor && (
            <motion.div
              key={itemKey}
              aria-hidden="true"
              // blur is halved below lg like the materials, it is the top mobile GPU cost
              className="pointer-events-none absolute inset-x-[-8%] top-[-6vh] h-[60vh] blur-[130px] max-lg:blur-[72px]"
              style={{
                background: `radial-gradient(ellipse 50% 45% at 50% 45%, ${ambientColor}, transparent)`,
              }}
              initial={{ opacity: 0 }}
              // the live trailer owns the color, so the still-artwork spill dims slightly
              animate={{ opacity: trailerLive ? 0.12 : 0.16 }}
              exit={{ opacity: 0, transition: { duration: 0.2, ease: EXPO_IN } }}
              transition={{ duration: 0.75, ease: EXPO_OUT }}
            />
          )}
        </AnimatePresence>

        <motion.div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={details ? details.title : "Title details"}
          className="material-modal detail-sheet"
          variants={dialogVariants(true)}
          initial="initial"
          animate="animate"
          exit="exit"
          onKeyDown={onPanelKeyDown}
        >
          <button
            data-action="icon"
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className={`${FLOATING_CONTROL} absolute right-4 top-4 z-30`}
          >
            <X size={20} aria-hidden="true" />
          </button>

          {trail.length > 0 && (
            <button
              data-action="icon"
              type="button"
              onClick={() => {
                setTrailerLiveKey(null);
                openDetail(trail[trail.length - 1]);
                setTrail((history) => history.slice(0, -1));
              }}
              aria-label="Back to previous title"
              className={`${FLOATING_CONTROL} absolute left-4 top-4 z-30`}
            >
              <ArrowLeft size={20} aria-hidden />
            </button>
          )}
          <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="detail-stage">
              <div
                className={`absolute inset-0 ${
                  detailsQuery.isPending ? "shimmer" : "bg-surface-2"
                }`}
              >
                <AnimatePresence initial={false}>
                  {backdropUrl && (
                    <motion.div
                      key={itemKey}
                      className="absolute inset-0"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.38, ease: EXPO_OUT }}
                    >
                      <TmdbImage
                        src={backdropUrl}
                        alt=""
                        width={1280}
                        height={720}
                        fetchPriority="high"
                        className="h-full w-full object-cover"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div
                aria-hidden="true"
                className="detail-shade"
              />

              <AnimatePresence initial={false}>
                <motion.div
                  key={itemKey}
                  className="relative z-10"
                  exit={{ opacity: 0, transition: { duration: 0.18, ease: EXPO_IN } }}
                >
                  {detailsQuery.isPending ? (
                    <div className="flex flex-col gap-3 p-6 max-lg:p-4">
                      <div
                        className="shimmer h-10 w-56 rounded-ctl"
                        aria-hidden="true"
                      />
                      <div className="flex items-center gap-3">
                        <div
                          className="shimmer h-10 w-32 rounded-xl"
                          aria-hidden="true"
                        />
                        <div
                          className="shimmer h-10 w-36 rounded-full"
                          aria-hidden="true"
                        />
                        <div
                          className="shimmer size-10 rounded-full"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  ) : details ? (
                    <div className="detail-action-group">
                      <motion.div
                        className="flex min-h-14 items-end"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.36, ease: EXPO_OUT }}
                      >
                        <TitleArt title={details.title} details={details} />
                      </motion.div>
                      <DetailFacts details={details} />
                      <motion.div
                        variants={controlsStagger}
                        initial="hidden"
                        animate="show"
                        className="detail-actions"
                      >
                        <motion.div variants={controlsRise}>
                          <motion.button
                            data-action="primary"
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            transition={SPRING_SNAPPY}
                            onClick={playNow}
                            className="scope-play"
                          >
                            <Play size={18} fill="currentColor" aria-hidden="true" />
                            {playLabel}
                            {continueEntry?.season != null && continueEntry.episode != null && (
                              <span className="text-xs font-semibold">S{continueEntry.season} E{continueEntry.episode}</span>
                            )}
                            {playLabel.startsWith("Resume") && playTimeLeft && (
                              <span className="hidden text-sm font-medium text-black/65 sm:inline">
                                {playTimeLeft}
                              </span>
                            )}
                          </motion.button>
                        </motion.div>
                        <motion.div variants={controlsRise}>
                          <motion.button
                            data-action="save"
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            transition={SPRING_SNAPPY}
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
                            aria-pressed={inWatchlist}
                            aria-label={
                              inWatchlist
                                ? `Remove ${details.title} from watchlist`
                                : `Add ${details.title} to watchlist`
                            }
                            className="grid size-10 place-items-center rounded-full border-2 border-white/50 bg-white/5 text-ink transition-colors duration-250 ease-in-out hover:border-white max-lg:size-11 [@media(pointer:coarse)]:size-11"
                          >
                            {inWatchlist ? (
                              <Check size={20} aria-hidden="true" />
                            ) : (
                              <Plus size={20} aria-hidden="true" />
                            )}
                          </motion.button>
                        </motion.div>
                        {trailerKey && (
                          <motion.div variants={controlsRise}>
                            <motion.button
                              data-action="secondary"
                              type="button"
                              whileTap={{ scale: 0.94 }}
                              transition={SPRING_SNAPPY}
                              onClick={() => setTrailerLiveKey(trailerLive ? null : itemKey)}
                              aria-expanded={trailerLive}
                              className="scope-info"
                            >
                              <Clapperboard size={16} aria-hidden="true" />
                              {trailerLive ? "Hide trailer" : "Trailer"}
                            </motion.button>
                          </motion.div>
                        )}
                      </motion.div>
                    </div>
                  ) : null}
                </motion.div>
              </AnimatePresence>
            </div>
            {trailerLive && trailerSrc && (
              <iframe
                src={trailerSrc}
                title={`Trailer for ${details?.title}`}
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                className="aspect-video w-full bg-black"
              />
            )}
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={itemKey}
                className="detail-content"
                exit={{ opacity: 0, transition: { duration: 0.18, ease: EXPO_IN } }}
              >
                {detailsQuery.isPending && <DetailBodySkeleton />}
                {detailsQuery.isError && (
                  <div className="max-w-2xl">
                    <p className="text-sm text-ink">
                      Could not load this title.{" "}
                      {queryErrorMessage(detailsQuery.error) ??
                        "Unknown error."}{" "}
                      <button
                        data-action="quiet"
                        type="button"
                        onClick={() => detailsQuery.refetch()}
                        className="font-semibold text-ink underline underline-offset-2 transition-colors duration-250 ease-in-out hover:text-white"
                      >
                        Try again
                      </button>
                    </p>
                  </div>
                )}
                {details && (
                  <DetailBody
                    details={details}
                    onPlayEpisode={playEpisode}
                    onOpenSimilar={openSimilar}
                    onServerChange={setServerMenuOpen}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

export default function TitleDetailModal() {
  const detail = useUIStore((state) => state.detail);
  const closeDetail = useUIStore((state) => state.closeDetail);

  return (
    <AnimatePresence>
      {detail !== null && (
        <DetailOverlay
          key="title-detail-overlay"
          item={detail}
          onClose={closeDetail}
        />
      )}
    </AnimatePresence>
  );
}
